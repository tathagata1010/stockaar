// Every calculator against figures worked out elsewhere, and every one of them at its limits.
//   npx tsx scripts/check-calculators.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import { CALC_GROUPS, CALCS, calcOf, hrefOf } from "../lib/calc";
import { answer, fromQuery, given, startOf, toQuery } from "../lib/calc/run";
import { money, span } from "../lib/calc/say";
import { emi, incomeTax, loanFor, rateOf, repay } from "../lib/calc/sums";
import type { Answer, Calc } from "../lib/calc/types";

let n = 0;
const test = (name: string, run: () => void) => { try { run(); n++; } catch (e) { console.error(`FAILED: ${name}`); throw e; } };
const near = (a: number, b: number, by = 1) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const get = (id: string, set: Record<string, string | number> = {}): Answer => {
  const c = calcOf(id); assert.ok(c, id);
  const r = answer(c, { ...startOf(c), ...Object.fromEntries(Object.entries(set).map(([k, v]) => [k, String(v)])) });
  assert.ok(!("error" in r), `${id}: ${"error" in r ? r.error : ""}`); return r;
};
const fails = (id: string, set: Record<string, string | number>) => { const c = calcOf(id)!, r = answer(c, { ...startOf(c), ...Object.fromEntries(Object.entries(set).map(([k, v]) => [k, String(v)])) }); assert.ok("error" in r, `${id} should not have an answer`); };
const main = (id: string, set?: Record<string, string | number>) => get(id, set).main.value;

test("growing", () => {
  near(main("sip"), 2_323_391, 2);
  near(main("lumpsum"), 310_585, 1);
  near(main("cagr", { from: 100_000, to: 200_000, years: 6 }), 12.246, 0.001);
  // Microsoft's own example for XIRR.
  near(main("xirr", { flows: "2008-01-01:-10000;2008-03-01:2750;2008-10-30:4250;2009-02-15:3250;2009-04-01:2750" }), 37.336, 0.01);
  near(main("inflation", { amount: 100, rate: 6, years: 12 }), 201.22, 0.01);
  near(main("compound-interest", { once: 100_000, rate: 8, years: 5, often: 4 }), 148_594.74, 0.1);
  // The goal's monthly amount, put through the SIP calculator, reaches the goal.
  const goal = main("goal", { goal: 1_000_000, years: 10, inflation: 0, rate: 12, have: 0 });
  near(main("sip", { monthly: goal, years: 10, rate: 12 }), 1_000_000, 1);
  // The month it names is the first at which the amount is there.
  const m = main("crorepati", { goal: 10_000_000, monthly: 15_000, step: 0, rate: 12, have: 0 }), at = (x: number) => main("sip", { monthly: 15_000, rate: 12, years: x / 12 });
  assert.ok(at(m) >= 10_000_000 && at(m - 1) < 10_000_000);
  assert.ok(main("sip-or-lumpsum") > 0 && main("cost-of-waiting") > 0);
  near(main("fund-fees", { a: 1, b: 1 }), 0, 0.001);
  // Nothing earned and nothing raised: the money lasts exactly as long as it divides.
  near(main("swp", { have: 1_200_000, draw: 10_000, raise: 0, rate: 1 }), 126, 1);
});
test("saving", () => {
  near(main("fixed-deposit", { once: 100_000, rate: 7, months: 60 }), 141_478, 1);
  // Checked against the published tables for these schemes.
  near(main("ppf"), 4_068_209, 2);
  near(main("sukanya-samriddhi", { yearly: 150_000 }), 7_182_119, 60_000);
  near(main("senior-citizen-savings", { once: 3_000_000 }), 61_500, 0.01);
  near(main("nsc"), 144_903, 1);
  near(main("post-office-monthly-income"), 5_550, 0.01);
  assert.equal(main("kisan-vikas-patra"), 115);
  const rd = main("recurring-deposit", { monthly: 5_000, rate: 7, months: 60 });
  near(rd, 359_665, 700);
  // Your 12% and your employer's, less the part that goes to the pension.
  const pf = get("epf", { basic: 25_000, age: 57, have: 0, raise: 0, rate: 8.25 });
  near(pf.parts![0].value, 36_000); near(pf.parts![1].value, 36_000 - 25_000 * 0.0833 * 12, 1);
  assert.ok(get("nps").lines.some((l) => l.label === "Buys the pension"));
  fails("post-office-monthly-income", { once: 1_200_000 });
});
test("borrowing", () => {
  near(emi(5_000_000, 8.5, 240), 43_391, 1); near(main("emi"), 43_391, 1);
  near(loanFor(43_391.16, 8.5, 240), 5_000_000, 50);
  const plain = repay(5_000_000, 8.5, emi(5_000_000, 8.5, 240))!; assert.equal(plain.length, 240); near(plain.at(-1)!.left, 0, 0.5);
  assert.equal(repay(100_000, 24, 1_000), null);
  assert.ok(main("loan-prepayment") > 500_000);
  // A flat rate, turned into the real one, gives the same EMI.
  const real = main("flat-rate", { loan: 500_000, rate: 8, years: 4 }); near(emi(500_000, real, 48), (500_000 + 160_000) / 48, 0.01); assert.ok(real > 14 && real < 15);
  fails("loan-switch", { to: 9.5 }); fails("loan-eligibility", { now: 60_000 });
  assert.ok(main("credit-card") > 100_000);
});
test("tax", () => {
  // From the income-tax department's own worked rates for 2025-26, unchanged for 2026-27.
  assert.equal(incomeTax(1_275_000, "new").total, 0);
  assert.equal(incomeTax(1_200_000, "new", { salaried: false }).total, 0);
  near(incomeTax(1_500_000, "new").total, 97_500);
  near(incomeTax(2_400_000, "new", { salaried: false }).total, 312_000);
  near(incomeTax(1_210_000, "new", { salaried: false }).total, 10_400);
  near(incomeTax(1_000_000, "old", { salaried: false }).total, 117_000);
  assert.equal(incomeTax(500_000, "old", { salaried: false }).total, 0);
  // Crossing ₹50 lakh never costs more than what was earned above it.
  near(incomeTax(5_100_000, "new", { salaried: false }).total, 1_180_000 * 1.04);
  near(incomeTax(6_000_000, "new", { salaried: false }).total, 1_380_000 * 1.1 * 1.04);
  let was = 0;
  for (let i = 0; i < 60_000_000; i += 13_700) for (const r of ["new"] as const) { const t = incomeTax(i, r).total; assert.ok(t >= was - 1, `tax falls at ${i}`); assert.ok(t - was <= 13_700 * 1.05 + 1, `tax jumps at ${i}`); was = t; }
  near(main("hra"), 22_000 * 12); near(main("hra", { city: "rest", rent: 60_000 }), 24_000 * 12);
  near(main("gratuity"), 276_923); near(main("gratuity", { years: 7, months: 7 }), 276_923); fails("gratuity", { years: 4 }); assert.equal(main("gratuity", { pay: 1_000_000, years: 30 }), 2_000_000);
  near(main("gst"), 1_800); near(main("gst", { way: "take", price: 11_800 }), 1_800);
  near(main("capital-gains-tax", { buy: 500, sell: 900, q: 500, bought: "2025-01-15", sold: "2026-06-15" }), 9_750);
  const pay = get("take-home-salary"); assert.ok(pay.main.value > 90_000 && pay.main.value < 125_000);
  near(pay.parts!.reduce((a, p) => a + p.value, 0), 1_500_000);
});
test("planning", () => {
  // Someone who saves what the page says has nothing left at the end, and not before.
  const r = get("retirement"), rows = r.years!.rows; near(rows.at(-1)!.a, 0, 2_000); assert.ok(rows.at(-2)!.a > 100_000);
  assert.ok(main("financial-independence", { save: 80_000 }) < main("financial-independence"));
  near(main("emergency-fund"), 150_000); near(main("budget"), 16_000); near(main("net-worth"), 4_700_000);
  near(main("life-cover", { earn: 0 }), 45_000 * 300 + 3_000_000 + 2_500_000 - 1_500_000);
  fails("retirement", { stop: 35, now: 40 });
});
test("shares", () => {
  const t = get("trading-charges", { dp: 0 });
  // 40 brokerage, 102 STT, 3.13 exchange, 0.10 SEBI, 7.50 stamp duty, 7.78 GST.
  near(t.main.value, 160.52, 0.02);
  near(main("average-price"), 525); near(main("average-price", { q3: 100, p3: 400 }), 462.5);
  assert.equal(main("position-size"), 200); near(main("recover-a-loss", { fall: 50 }), 100);
  near(main("dividend-income", { slab: 0, paid: 20, price: 400, want: 10_000 }), 2_400_000);
  fails("position-size", { out: 510 });
});
test("words for amounts", () => {
  assert.equal(money(2_323_391), "₹23.2 lakh"); assert.equal(money(9_999), "₹9,999"); assert.equal(money(12_345_678), "₹1.23 crore"); assert.equal(money(-150_000), "-₹1.5 lakh");
  assert.equal(span(29), "2 years 5 months"); assert.equal(span(12), "1 year"); assert.equal(span(1), "1 month");
});
const text = (c: Calc) => JSON.stringify([c.name, c.asks, c.about, c.how, c.next, c.fields.map((f) => [f.label, f.hint])]);
const pages = new Set(["/funds", "/funds/compare", "/tools/returns", "/tools/portfolio", "/scans", ...fs.readdirSync("app/(app)").map((d) => `/${d}`)]);
test("every calculator is complete", () => {
  assert.equal(new Set(CALCS.map((c) => c.id)).size, CALCS.length); assert.ok(CALCS.length >= 40, `${CALCS.length}`);
  for (const g of CALC_GROUPS) assert.ok(CALCS.some((c) => c.group === g.id), g.id);
  for (const c of CALCS) {
    assert.ok(c.how.length && c.next.length === 3 && c.asks.endsWith("?") && c.about.length > 50 && c.about.length < 170, c.id);
    assert.ok(!/recommend|advise |guarantee|\bbest\b/i.test(text(c)), `${c.id} promises or recommends`);
    for (const x of c.next) {
      const at = x.href.match(/^\/calculators\/(.+)$/)?.[1];
      assert.ok(at ? calcOf(at) && !calcOf(at)!.href : pages.has(x.href) || CALCS.some((o) => o.href === x.href) || x.href.startsWith("/funds/category/"), `${c.id} leads to ${x.href}`);
      assert.notEqual(x.href, hrefOf(c), `${c.id} leads to itself`);
    }
    for (const f of c.fields) if ("min" in f) assert.ok(f.start >= f.min && f.start <= f.max && f.step > 0, `${c.id}.${f.id}`);
    for (const s of c.starts ?? []) for (const k of Object.keys(s.set)) assert.ok(c.fields.some((f) => f.id === k), `${c.id} ${s.name} ${k}`);
  }
});
test("every calculator keeps its head at the limits", () => {
  const sound = (c: Calc, v: Record<string, string>, what: string) => {
    const r = answer(c, v); if ("error" in r) return;
    const said = JSON.stringify(r); assert.ok(!/NaN|undefined|Infinity|null/.test(said), `${c.id} ${what}: ${said.slice(0, 300)}`);
    for (const p of r.parts ?? []) assert.ok(p.value >= -0.01, `${c.id} ${what}: ${p.label} is ${p.value}`);
    for (const y of r.years?.rows ?? []) assert.ok(y.a >= -0.01 && y.b >= -0.01, `${c.id} ${what}: ${y.at} ${y.a} ${y.b}`);
    assert.ok(r.lines.filter((l) => l.strong).length === 1 && r.says.length < 170, `${c.id} ${what}: ${r.says}`);
  };
  for (const c of CALCS) {
    const start = startOf(c); assert.ok(!("error" in answer(c, start)), `${c.id} opens with an error`); sound(c, start, "start");
    for (const f of c.fields) {
      if ("min" in f) for (const v of [f.min, f.max, (f.min + f.max) / 2, ""]) sound(c, { ...start, [f.id]: String(v) }, `${f.id}=${v}`);
      if (f.kind === "choice") for (const [o] of f.options) sound(c, { ...start, [f.id]: o }, `${f.id}=${o}`);
    }
    sound(c, Object.fromEntries(c.fields.map((f) => [f.id, "min" in f ? String(f.min) : String(f.start)])), "all lowest");
    sound(c, Object.fromEntries(c.fields.map((f) => [f.id, "max" in f ? String(f.max) : String(f.start)])), "all highest");
    for (const s of c.starts ?? []) sound(c, { ...start, ...Object.fromEntries(Object.entries(s.set).map(([k, v]) => [k, String(v)])) }, s.name);
  }
});
test("no pile of dots is labelled nought, and a headline is never a minus figure at the start", () => {
  for (const c of CALCS) {
    const a = answer(c, startOf(c)); assert.ok(!("error" in a), c.id);
    const parts = (a as Answer).parts ?? [], all = parts.reduce((s, p) => s + p.value, 0);
    for (const p of parts) assert.ok(p.value / all < 0.02 || p.value >= 0.5, `${c.id}: ${p.label} ${p.value}`);
    assert.ok((a as Answer).main.value >= 0, `${c.id} opens on ${(a as Answer).main.value}`);
  }
});
test("an address opens the same sum", () => {
  const c = calcOf("emi")!, v = { ...startOf(c), loan: "800000", rate: "9.5" };
  assert.equal(toQuery(c, startOf(c)), ""); assert.equal(toQuery(c, v), "loan=800000&rate=9.5");
  assert.deepEqual(fromQuery(c, new URLSearchParams(toQuery(c, v))), v);
  assert.deepEqual(fromQuery(c, new URLSearchParams("rate=900&loan=abc&years=-3&other=1")), startOf(c));
  assert.equal(given(c, { ...v, years: "500" }).n("years"), 30);
  assert.equal(rateOf([{ at: 0, amount: 5 }]), null);
});
console.log(`Calculators: ${n} checks passed, ${CALCS.length} calculators`);
