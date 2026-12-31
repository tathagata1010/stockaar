// The pictures that open a page of companies: every dot stands in a column that is true of it,
// and every sentence is counted from the dots beneath it.
import assert from "node:assert/strict";
import type { Announcement } from "../lib/announcements";
import { KINDS } from "../lib/announcements";
import { holdersOf } from "../lib/holders";
import type { Investor } from "../lib/investors";
import { companiesOf, exampleBasket, filingsOf, indicesOf, matchesOf, middleOf, moversOf, partOfDay } from "../lib/regroup";
import type { ScanRow } from "../lib/scans";
import { tugOf } from "../lib/sector-tug";
import { packNumber, type StockDays } from "../lib/stock-days";
import { readStir, sameSession, stirOf, withToday } from "../lib/stir";

let n = 0;
const check = (name: string, run: () => void) => { run(); n++; console.log(`  ok ${name}`); };
console.log("Pictures");
const row = (s: string, o: Partial<ScanRow> = {}): ScanRow => ({ s, n: `${s} Ltd`, sec: "Banks", p: 100, d: 1, r1m: 2, r3m: 0, r6m: 0, r1y: 10, pe: null, mc: 1e11, vol: null, rsi: null, roe: null, dy: null, st: null, sd: null, stage: null, sp: [], q: null, ry: null, ey: null, qp: [], deb: null, hi: null, sc: null, fs: null, rc: null, cf: null, fy: null, s3: null, p3: null, mf: null, ig: null, pb: null, dl: null, dk: null, ol: null, m: 0, c: 0, ...o }) as ScanRow;
const inColumn = (g: { rows: { k: number[] }[] }, q: number, k: number) => g.rows.filter((r) => r.k[q] === k).length;

check("movers: a rise is never drawn as a fall, and the count is the one in the sentence", () => {
  const g = moversOf([row("A", { d: 0.4 }), row("B", { d: 7, r1m: 25 }), row("C", { d: -2.5, r1m: -20 }), row("D", { d: -60, r1y: 80 }), row("E", { d: null, r1m: null, r1y: null })]);
  const by = Object.fromEntries(g.rows.map((r) => [r.s, r]));
  assert.deepEqual([by.A.k[0], by.B.k[0], by.C.k[0]], [3, 5, 1]);
  assert.equal(by.D.k[0], -1, "a split nobody has adjusted for is not a fall of 60%");
  assert.deepEqual(by.E.k, [-1, -1, -1]);
  assert.equal(moversOf([row("CRASH", { d: -32 }), row("A", { d: 1 })]).rows[0].k[0], 0, "a real crash is shown");
  assert.match(g.questions[0].says, /^2 of 3 companies rose\. The one in the middle rose 0\.4%\.$/);
  assert.match(g.questions[1].says, /3 are up\. 1 has gained more than 20%, and 1 lost that much/);
  assert.match(g.questions[2].says, /4 are up\. 1 has gained more than 50%, and 0 lost that much/);
});
check("the middle of a list", () => { assert.equal(middleOf([3, 1, 2]), 2); assert.equal(middleOf([4, 1, 2, 3]), 2.5); assert.equal(middleOf([]), 0); });
check("companies: size and share price are told apart", () => {
  const all = Array.from({ length: 120 }, (_, i) => row(`S${i}`, { mc: 1e10 * (i + 1), sec: i % 3 ? "IT" : "Banks", p: 600 + i }));
  all.push(row("DEAR", { p: 139_000, mc: 6e11 }), row("GIANT", { p: 293, mc: 3.6e12, sec: "Consumer" }));
  const g = companiesOf(all)!;
  assert.equal(g.questions[2].says, "One share of DEAR Ltd costs ₹1,39,000 and one of GIANT Ltd ₹293, yet GIANT Ltd is worth 6.0 times as much.");
  assert.match(g.questions[1].says, /^IT has the most companies, 80, then Banks with 41\.$/);
  for (let q = 0; q < 3; q++) assert.equal(g.rows.filter((r) => r.k[q] >= 0).length, all.length, "everybody has a place");
  assert.equal(companiesOf(all.slice(0, 50)), null, "no picture from a list that is mostly missing");
});
check("scan match: the strong ones and their cautions", () => {
  const g = matchesOf([row("A", { m: 14, c: 1 }), row("B", { m: 12 }), row("C", { m: 3 }), row("D", { m: 0 })]);
  assert.equal(g.questions[0].says, "2 stocks pass 12 scans or more. 1 passes none at all.");
  assert.equal(g.questions[1].says, "Of the 2 that pass the most scans, 1 also raises a caution.");
  assert.deepEqual([0, 1, 4].map((k) => inColumn(g, 0, k)), [1, 1, 2]);
});
check("indices: best and worst are of the same span", () => {
  const g = indicesOf([{ n: "Nifty Pharma", href: "/a", w1: 2, m1: 5, y1: -3 }, { n: "Nifty 50", href: "/b", w1: -1, m1: 1, y1: 12 }, { n: "Nifty India Defence", href: "/c", w1: 0.5, m1: null, y1: 40 }]);
  assert.equal(g.questions[0].says, "Over a week 2 of 3 are up. Pharma did best, +2.0%, and Nifty 50 worst, −1.0%.");
  assert.equal(g.questions[2].says, "Over a year 2 of 3 are up. Defence did best, +40.0%, and Pharma worst, −3.0%.");
});
check("announcements: the market's hours, its weekends and its holidays", () => {
  assert.deepEqual(["2026-12-30T09:14", "2026-12-30T09:15", "2026-12-30T15:29", "2026-12-30T15:30", "2026-12-30T19:00", "2026-12-27T12:00", "2026-12-25T12:00", "2026-12-31T00:14"].map((t) => partOfDay(`${t}:00+05:30`)), [0, 1, 1, 2, 3, 4, 4, 0]);
  const at = (kind: Announcement["kind"], t: string, symbol = "A"): Announcement => ({ id: t, symbol, company: "A", kind, text: "Text", url: null, at: `${t}:00+05:30` });
  const g = filingsOf([at("orders", "2026-12-30T10:00"), at("orders", "2026-12-30T18:00"), at("trouble", "2026-12-30T20:00", "B"), at("orders", "2026-12-30T21:00")], KINDS, new Set(["A"]));
  assert.equal(g.questions[0].says, "3 of 4 are orders won, more than any other kind.");
  assert.equal(g.questions[1].says, "75 of every 100 arrived while the market was shut, when nobody could trade on them.");
  assert.equal(g.rows[2].href, null, "no link to a page we do not have"); assert.equal(g.rows[0].href, undefined);
});
check("announcements: a tie is not called the most, and the example adds up", () => {
  const at = (kind: Announcement["kind"], i: number): Announcement => ({ id: `${kind}${i}`, symbol: "A", company: "A", kind, text: "Text", url: null, at: "2026-12-30T10:00:00+05:30" });
  const g = filingsOf([at("people", 1), at("people", 2), at("trouble", 1), at("trouble", 2), at("orders", 1)], KINDS, new Set(["A"]));
  assert.equal(g.questions[0].says, "2 of 5 are changes at the top. As many are tax orders, court cases, fines or stoppages.");
  const e = exampleBasket();
  assert.equal(e.rows.length, 100); assert.equal(inColumn(e, 1, 0), 56); assert.equal(inColumn(e, 2, 1), 11);
  assert.match(e.questions[1].says, /₹56 of every ₹100/); assert.match(e.questions[2].says, /₹11 of the ₹100/);
});
check("sectors: each side holds the companies that went that way", () => {
  const all = ["Banks", "IT", "Auto", "Pharma", "Power"].flatMap((sec, k) => [1, 2, 3, 4].map((i) => row(`${sec}${i}`, { sec, d: k - 2 + i / 10, r1m: -i, r1y: k })));
  const t = tugOf(all)!;
  assert.equal(t.spans[0].says, "3 of 5 sectors rose in the last session. Power did best, +2.3%, and Banks worst, −1.8%.");
  assert.equal(t.spans[1].says, "Every sector fell over a month. Banks fell least, −2.5%, and Power most, −2.5%.");
  assert.equal(t.rows.length, all.length);
  for (const [k, s] of t.sectors.entries()) assert.ok(Math.abs(s.avg[0] - t.rows.filter((r) => r.k === k).reduce((a, r) => a + r.v[0]!, 0) / 4) < 0.01);
  assert.equal(tugOf(all.slice(0, 8)), null);
});
check("a restless day is told by the days before it", () => {
  const days = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`), flat = (jump: (day: number) => number) => { let v = 100; return days.map((_, i) => packNumber((v *= 1 + jump(i) / 100), 3)).join(""); };
  const file: StockDays = { days, rows: { A: { c: flat(() => 0), v: "", d: "" }, B: { c: flat((i) => (i % 2 ? 4 : -4)), v: "", d: "" }, C: { c: flat((i) => (i === 29 ? -5 : 0)), v: "", d: "" }, D: { c: flat((i) => (i === 20 ? -50 : 0)), v: "", d: "" } } };
  const stir = stirOf(file, 25);
  assert.equal(stir.length, 25); assert.deepEqual(stir.at(-1), { day: "2026-11-30", up: 1, down: 1 });
  assert.equal(stir.find((d) => d.day === "2026-11-21")!.down, 1, "a split is left out");
  assert.equal(sameSession(file, [{ s: "C", last: 95, before: 100 }]), true); assert.equal(sameSession(file, [{ s: "C", last: 99, before: 95 }]), false);
  assert.equal(withToday(stir, { up: 9, down: 1 }, true).length, 25); assert.equal(withToday(stir, { up: 9, down: 1 }, false).at(-2)!.day, "2026-11-30");
  assert.equal(readStir(withToday(stir, { up: 9, down: 1 }, true))!.says, "A restless day: 10 companies moved more than 3%, mostly up. Usually it is 1. No other of the past 24 was as restless.");
  assert.match(readStir(stir.slice(0, 24))!.says, /^An ordinary day: 1 companies/);
  assert.equal(readStir(stir.slice(0, 10)), null);
});
check("holders: how many of their companies are up, never what they made", () => {
  const who = (slug: string, syms: string[]) => ({ slug, name: slug, kind: "person", stakes: syms.map((symbol) => ({ symbol, name: symbol })) }) as unknown as Investor;
  const syms = Array.from({ length: 10 }, (_, i) => `S${i}`), rows = Object.fromEntries(syms.map((s, i) => [s, row(s, { r1m: i - 5, r1y: i < 3 ? 5 : -5 })]));
  const h = holdersOf([who("a", syms), who("b", syms.slice(2)), who("c", syms.slice(0, 8)), who("few", syms.slice(0, 2)), who("four", syms.slice(0, 4))], rows)!;
  assert.deepEqual(h.holders.map((x) => x.slug), ["a", "b", "c", "four"]); assert.deepEqual(h.holders[0].up, [4, 3]);
  assert.equal(h.spans[1].says, "3 of the 8 companies c holds are up over a year. Across all 4 here it is 33 in every 100.");
});
console.log(`${n} picture checks passed`);
