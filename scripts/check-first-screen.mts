// The first screen: what it says about each group of companies, and how the dots stand in groups.
import assert from "node:assert/strict";
import { gathered, grouped, type FieldTag } from "../lib/field";
import { fieldOf } from "../lib/field-data";
import { everyoneOf, tellingOf, type Known } from "../lib/field-facts";
import type { ScanData } from "../lib/scan-data";

let n = 0;
const test = (name: string, run: () => void) => { try { run(); n++; } catch (e) { console.error(`Failed: ${name}`); throw e; } };
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const SECTORS = ["Pharma", "IT", "Banks", "Capital Goods", "Chemicals", "FMCG", "Consumer", "Metals", "Other", "Auto"];
const one = (x: Partial<Known> = {}): Known => ({ sec: "Banks", d: 0.5, hi: 10, r3m: 4, pe: 30, roe: 14, ...x });
const many = (k: number, x: (i: number) => Partial<Known> = () => ({})) => Array.from({ length: k }, (_, i) => one(x(i)));
const market = many(700, (i) => ({ sec: SECTORS[i % 10], d: i % 2 ? 1 : -1, hi: i % 3 ? 10 : 30, r3m: i % 2 ? 5 : -5 }));

test("a sector is named only when it turns up far more than it does in the market", () => {
  const t = tellingOf(many(50, (i) => ({ sec: i < 20 ? "Pharma" : SECTORS[1 + (i % 9)] })), market);
  assert.equal(t.finding, "20 are pharma stocks."); assert.equal(t.sector, "Pharma");
  assert.equal(tellingOf(many(50, (i) => ({ sec: SECTORS[i % 10] })), market).sector, null);
  assert.equal(tellingOf(many(17, (i) => ({ sec: i < 4 ? "IT" : SECTORS[2 + (i % 8)] })), market).sector, null, "four companies are too few to make a point of");
  assert.equal(tellingOf(many(50, () => ({ sec: "Other" })), market).sector, null, "the mixed bag is not a sector");
});
test("the counts it gives are the counts there are", () => {
  for (let k = 0; k < 400; k++) {
    const hits = many(3 + Math.floor(rnd() * 120), () => ({ sec: SECTORS[Math.floor(rnd() ** 2 * 10)], d: rnd() * 6 - 4 * rnd(), hi: rnd() * 50, r3m: rnd() * 40 - 25, pe: 5 + rnd() * 80, roe: rnd() * 40 })), fallen = k % 4 === 0;
    const t = tellingOf(hits, market, { fallen, past: k % 3 ? null : { beat: 40 + Math.floor(rnd() * 25) }, any: { beat: 49 } });
    for (const said of [t.finding, t.more]) {
      const c = Number(said.match(/\b(\d+)( of them)? (are|rose|fell)\b/)?.[1]);
      if (/one-year high/.test(said) && !/^Half/.test(said)) assert.equal(c, hits.filter((x) => x.hi! >= 20).length, said);
      if (/^Half/.test(said)) { const by = Number(said.match(/(\d+)%/)![1]); assert.ok(hits.filter((x) => x.hi! >= by).length * 2 >= hits.length, said); assert.ok(fallen); }
      if (/three months/.test(said)) assert.equal(c, hits.filter((x) => x.r3m! < 0).length, said);
      if (/\d+ (of them )?rose in the latest/.test(said)) assert.equal(c, hits.filter((x) => x.d! > 0).length, said);
      if (/ stocks\.| companies\.| makers\./.test(said) && t.sector && said === t.finding) assert.equal(c, hits.filter((x) => x.sec === t.sector).length, said);
      assert.doesNotMatch(said, /undefined|NaN|because|should|\bbuy\b|\bsell\b|will /i, said);
    }
    assert.ok(t.finding.length <= 56, t.finding); assert.ok(t.finding !== t.more || !t.finding);
  }
});
test("how such stocks did is told straight, and a small gap is called none", () => {
  const h = many(20), say = (beat: number) => tellingOf(h, market, { past: { beat }, any: { beat: 49 } }).more;
  assert.equal(say(56), "In the past year 56% of such stocks beat the Nifty in the month after, against 49% of all stocks."); assert.equal(say(40), "In the past year 40% of such stocks beat the Nifty in the month after, against 49% of all stocks.");
  assert.match(say(51), /did no better than others: 51%/); assert.match(say(46), /did no better than others: 46%/); assert.equal(tellingOf(h, market, { past: { beat: 60 }, any: null }).more.includes("Nifty"), false);
});
test("missing figures are not counted as anything", () => {
  const none = many(30, () => ({ d: null, hi: null, r3m: null, pe: null, roe: null, sec: "Other" })), t = tellingOf(none, market);
  assert.doesNotMatch(`${t.finding}${t.more}`, /high|three months|profit|₹/); assert.deepEqual(tellingOf([], market).finding, "");
});
test("the whole market is told the way most of it went", () => {
  assert.deepEqual(everyoneOf(many(10, (i) => ({ d: i < 7 ? -1 : 1, hi: i < 6 ? 25 : 5 }))), { n: 7, says: "of 10 companies fell in the latest session", finding: "6 are now 20% or more below their one-year high." });
  assert.match(everyoneOf(many(10, (i) => ({ d: i < 7 ? 1 : -1, hi: 5 }))).says, /rose/);
});

test("a count here is the count on the list, even for companies with a figure missing", () => {
  // The first has no market value, the second no price for the day. Both are on the lists.
  const rows = Object.fromEntries(many(200, (i) => ({ sec: SECTORS[i % 10], d: i === 1 ? null : i % 2 ? 1.2 : -0.7 })).map((k, i) => [`S${i}`, { ...k, s: `S${i}`, n: `Company ${i}`, mc: i === 0 ? null : 5e12 / (i + 1) }]));
  const list = Array.from({ length: 40 }, (_, i) => `S${i}`), f = fieldOf({ results: { rows, byScan: { "quality-low-debt": list, "promoters-buying": ["S0", "S1", "S2"] } }, snap: {} } as unknown as ScanData)!;
  assert.equal(f.symbols.length, 200); assert.equal(f.at.length, 600); assert.ok(f.at.every(Number.isFinite));
  assert.deepEqual(f.asks.map((a) => [a.id, a.hits.length]).sort(), [["promoters-buying", 3], ["quality-low-debt", 40]]);
  assert.deepEqual(f.quiet.map((i) => f.symbols[i]), ["S1"]); assert.equal(f.symbols.at(-1), "S0"); assert.equal(f.rose + f.fell, 199);
});

const spots = (at: number[]) => Array.from({ length: at.length / 3 }, (_, i) => ({ x: at[i * 3] / 1000, y: at[i * 3 + 1] / 1000, r: at[i * 3 + 2] / 1000 }));
const worthOf = (k: number) => Array.from({ length: k }, () => rnd() ** 4).sort((a, b) => b - a);
test("dots stand in their own groups, none on another, all inside the ring, and the names are readable", () => {
  let near = 0, all = 0;
  for (const k of [24, 31, 50, 66, 115, 180, 336]) for (let turn = 0; turn < 4; turn++) {
    const worth = worthOf(k), kinds = worth.map(() => SECTORS[Math.floor(rnd() ** 1.6 * 10)]), g = grouped(worth, kinds, "Pharma");
    if (!g) continue;
    const at = spots(g.at);
    assert.equal(at.length, k); assert.ok(g.at.every(Number.isFinite)); assert.equal(g.tags.reduce((a, t) => a + t.n, 0), k); assert.ok(g.tags.length >= 2 && g.tags.length <= 5);
    at.forEach((a, i) => { assert.ok(Math.hypot(a.x, a.y) + a.r < 0.875, `${k}: a dot at ${Math.hypot(a.x, a.y)}`); for (let j = i + 1; j < k; j++) assert.ok(Math.hypot(a.x - at[j].x, a.y - at[j].y) > a.r + at[j].r - 0.004, `${k}: dots ${i} and ${j} touch`); });
    for (const t of g.tags) { assert.equal(t.name === "Others" ? t.n : kinds.filter((x) => x === t.name).length, t.n); assert.equal(!!t.on, t.name === "Pharma"); }
    // Names beside each other on a phone 390 wide, where the picture's radius is 168.
    const box = (t: FieldTag) => ({ x: (t.x / 1000) * 168, y: (t.y / 1000) * 168, w: (t.name.length + String(t.n).length + 1) * 6.2 + 18, h: 22 });
    g.tags.forEach((a, i) => g.tags.slice(i + 1).forEach((b) => { all++; const A = box(a), B = box(b); if (Math.abs(A.x - B.x) < (A.w + B.w) / 2 && Math.abs(A.y - B.y) < (A.h + B.h) / 2) near++; }));
    for (const t of g.tags.map(box)) assert.ok(Math.abs(t.x) + t.w / 2 < 179 && t.y + t.h / 2 < 172, `${k}: ${JSON.stringify(t)} is off the picture`);
  }
  assert.ok(near / all < 0.03, `${near} of ${all} pairs of names lie on each other`);
});
test("a short list, or one of a single kind, stays together", () => {
  assert.equal(grouped(worthOf(17), worthOf(17).map(() => "IT")), null); assert.equal(grouped(worthOf(40), worthOf(40).map(() => "IT")), null); assert.equal(spots(gathered(worthOf(17))).length, 17);
});
test("the same companies always stand in the same places", () => { const w = worthOf(60), k = w.map((_, i) => SECTORS[i % 5]); assert.deepEqual(grouped(w, k), grouped(w, k)); });
console.log(`First screen: ${n} checks passed`);
process.exit(0);
