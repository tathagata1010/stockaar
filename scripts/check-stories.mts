// The moving pictures: that every dot is accounted for, that a sentence matches its picture,
// and that nothing is drawn outside its stage.
// Run: npx tsx scripts/check-stories.mts
import assert from "node:assert/strict";
import { asColumns, asGroups, asLine, asRing, shareOut, spread, type Look } from "../lib/dots";
import { marketYear } from "../lib/market-year";
import { along, LEVELS, levelOf, SAME, write } from "../lib/market-year-scale";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { sectorRace } from "../lib/sector-race";
import { DOTS, moneyScene, ownersScene, profitScene, verdictScene, yearScene, type Scene } from "../lib/story";
import { seriesOf, type StockDay, type StockDays } from "../lib/stock-days";
import { twelveOf } from "../lib/twelve";
import type { YearFigures } from "../lib/statements";
import type { ShareholdingBreakdown } from "../lib/xbrl-shp";
import indexSeed from "../lib/index-days-seed.json";
import stockSeed from "../lib/stock-days-seed.json";
import type { IndexFile } from "../lib/index-days";

const total = (a: number[]) => a.reduce((x, y) => x + y, 0);

// --- sharing out a hundred
assert.deepEqual(shareOut([1, 1, 1]), [34, 33, 33]);
assert.deepEqual(shareOut([0, 0]), [0, 0]);
assert.deepEqual(shareOut([-5, 10]), [0, 100], "a loss takes no dots");
for (let i = 1; i < 60; i++) assert.equal(total(shareOut([i, 7, 13.3, i * 2.7, 0.2])), 100);
assert.deepEqual(spread([1, 2, 3, 4, 5], 3), [1, 3, 5]);
assert.equal(spread([5, 6], 100).length, 100);

// --- every picture has all its dots, and they stay on the stage
const inside = (looks: Look[], w: number, h: number, what: string) => looks.forEach((l) => assert(Number.isFinite(l.x + l.y + l.r) && l.x - l.r >= -1 && l.x + l.r <= w + 1 && l.y - l.r >= -1 && l.y + l.r <= h + 1, `${what} at ${w}x${h}: ${JSON.stringify(l)}`));
const part = (n: number) => ({ n, big: String(n), small: "", ink: "d1" as const });
for (const [w, h] of [[318, 250], [350, 290], [350, 520], [410, 430], [450, 380], [700, 300]]) {
  const line = asLine(spread(Array.from({ length: 250 }, (_, i) => 100 + Math.sin(i / 9) * 30), DOTS), w, h);
  assert.equal(line.looks.length, DOTS); inside(line.looks, w, h, "line");
  for (const counts of [[20, 20, 20, 20, 20], [0, 0, 0, 100], [34, 33, 33], [1, 4, 95]]) { const c = asColumns(counts, w, h, { inks: () => "d1", most: 13, top: 34, foot: 30 }); assert.equal(c.looks.length, 100); inside(c.looks, w, h, `columns ${counts}`); }
  for (const split of [[74, 18, 6, 2], [28, 52, 17, 3], [97, 1, 1, 1], [25, 25, 25, 25], [88, 12], [40, 30, 10, 10, 10]]) {
    const g = asGroups(split.map(part), w, h); assert.equal(g.looks.length, 100); inside(g.looks, w, h, `groups ${split}`); assert.equal(g.tags.length, split.length);
    g.tags.forEach((t) => assert(t.at === "right" ? t.x + 40 < w : t.x - t.wide / 2 >= -1 && t.x + t.wide / 2 <= w + 1, `words off the side at ${w}x${h} for ${split}`));
  }
  assert.equal(asRing(["up", "up", "warn", "soft", "up", "down"], DOTS, w / 2, h / 2, 60).filter((l) => l.c === "warn").length > 10, true);
}

// --- a year of prices
const days = (closes: (number | null)[], from = "2025-01-06"): StockDay[] => closes.map((close, i) => ({ day: new Date(Date.parse(from) + i * 86_400_000).toISOString().slice(0, 10), close, traded: 1, delivery: 50 }));
const year = yearScene(days(Array.from({ length: 366 }, (_, i) => 100 + i / 3.65)), null)!;
assert.match(year.says, /^The price rose 100% in a year$/); assert.match(year.note, /₹10,000 then would be ₹20,000 now/);
assert.match(yearScene(days(Array.from({ length: 60 }, (_, i) => 100 - i)), null)!.says, /^The price fell 59% since 6 Jan 2025$/, "a new listing is not called a year");
assert.match(yearScene(days(Array.from({ length: 366 }, () => 100)), null)!.says, /about where it was a year ago/);
assert.match(yearScene(days([...Array.from({ length: 200 }, () => 100), ...Array.from({ length: 100 }, () => 40)]), null)!.note, /split off part of its business/);
assert.equal(yearScene(days([100, 101]), null), null);

// --- profit, and where the money goes
const y = (n: number, o: Partial<YearFigures>): YearFigures => ({ y: `20${n}-03`, ...o } as YearFigures);
assert.match(profitScene([y(23, { profit: 100 }), y(24, { profit: 150 }), y(25, { profit: 200 })])!.says, /^Yearly profit grew from ₹100 Cr to ₹200 Cr$/);
assert.match(profitScene([y(23, { profit: -100 }), y(24, { profit: 5 }), y(25, { profit: 200 })])!.says, /^From a loss in FY23 to a profit of ₹200 Cr$/);
assert.match(profitScene([y(23, { profit: 100 }), y(24, { profit: 5 }), y(25, { profit: -20 })])!.says, /^It lost ₹20 Cr in FY25$/);
assert.equal(profitScene([y(23, { profit: -1 }), y(24, { profit: -2 }), y(25, { profit: -3 })]), null, "no profit, no dots");
assert.match(profitScene([y(23, { profit: -9, sales: 100 }), y(24, { profit: -5, sales: 100 }), y(25, { profit: 80, sales: 100 })])!.note, /look for a one-off gain/);
const kept = moneyScene([y(24, { sales: 1000, profit: 150 }), y(25, { sales: 1000, profit: 180, tax: 60, interest: 10, dep: 20 })], false)!;
assert(kept.kind === "split"); assert.match(kept.says, /it kept ₹18$/); assert.match(kept.note, /The year before it was ₹15/); assert.deepEqual(kept.parts.map((p) => p.n), [73, 18, 6, 2, 1]);
const bank = [y(25, { assets: 1000, equity: 120, sales: 90, profit: 15 })];
assert.match(moneyScene(bank, true)!.says, /₹12 is its shareholders' own/); assert.match(moneyScene([y(25, { assets: 1000, equity: 700, sales: 90, profit: 40 })], true)!.says, /it kept ₹44/, "an exchange is not a lender");
assert.equal(moneyScene([y(25, { sales: 100, profit: -5 })], false), null);

// --- owners
const q = (asOnDate: string, promoter: number, fii: number, dii: number, retail: number) => ({ asOnDate, promoter, fii, dii, retail, others: 0, mf: 0, insurance: 0, banksFi: 0, bodies: 0 }) as ShareholdingBreakdown;
const own = ownersScene([q("2025-09-30", 71.8, 10, 12, 6.2), q("2026-09-30", 71.8, 8.9, 14, 5.3)])!;
assert(own.kind === "split"); assert.match(own.says, /promoters own 72 of every 100/); assert.equal(total(own.parts.map((p) => p.n)), 100); assert.match(own.note, /Indian institutions held 12, now 14/);
assert.match(ownersScene([q("2025-12-31", 0, 43.9, 46.7, 9.4), q("2026-03-31", 0, 34.5, 39.9, 25.6)])!.note, /^Filed for March 2026/, "holders counted under another heading is not a sale");
assert.match(ownersScene([q("2026-09-30", 0, 43, 30, 27)])!.says, /no promoter\. Foreign institutions own the most, 43/);
assert.equal(ownersScene([], undefined), null);

// --- the six answers
const answers = [true, false, undefined].map((good, i) => ({ question: `Q${i}`, answer: "A", good, href: "#x" }));
assert.equal(verdictScene(answers)!.says, "1 of 3 look fine, 1 worth a closer look"); assert.equal(verdictScene([]), null);

// --- the real files: every company, every picture
const file = stockSeed as unknown as StockDays, index = indexSeed as unknown as IndexFile, nifty = { days: index.days, closes: index.rows["nifty-50"].d };
let told = 0;
for (const { symbol } of NSE_SYMBOLS) {
  const s: Scene | null = yearScene(seriesOf(file, symbol), nifty);
  if (!s || s.kind !== "year") continue;
  told++; assert.equal(s.values.length, DOTS); assert.doesNotMatch(s.says + s.note + s.began, /NaN|undefined|Infinity|Invalid/, symbol); s.marks.forEach((m) => assert(m.i >= 0 && m.i < DOTS));
}
assert(told > 700, `only ${told} companies have a year to show`);

// --- the market's year
assert(Math.abs(along(-60)) < 1e-9 && Math.abs(along(100) - 1) < 1e-9 && along(400) === 1 && along(0) > 0.4 && along(0) < 0.5);
assert(levelOf(write(-90)) === 0 && levelOf(write(900)) === LEVELS - 1 && Math.abs(levelOf(write(0)) - SAME) <= 0.5);
const all = marketYear(file, index)!;
assert(all.rows.length > 650); assert.equal(all.nifty.length, all.weeks.length); assert.equal(all.nifty[0], 0);
for (const r of all.rows) { assert.equal(r.c.length, all.weeks.length, r.s); assert([...r.c].every((c) => levelOf(c) >= 0)); if (Math.abs(r.r) > 1) assert.equal(levelOf(r.c.at(-1)!) > SAME, r.r > 0, `${r.s} ${r.r}`); }

// --- the sector race ends on the real figures
const race = sectorRace(index)!;
assert(race.rows.length >= 10 && race.rows.filter((r) => r.all).length === 1); assert.equal(race.weeks.at(-1), index.weeks.at(-1));
for (const r of race.rows) { const w = index.rows[r.id].w, first = w.find((v) => v)!; assert(Math.abs(r.v.at(-1)! - (w.at(-1)! / first) * 10_000) < 1, r.name); assert.equal(r.v[0], 10_000); assert.equal(r.v.length, race.weeks.length); }
for (const e of race.events) { const gap = Date.parse(race.weeks[e.i]) - Date.parse(e.on); assert(gap >= 0 && gap < 21 * 86_400_000, e.text); }

// --- today's twelve: no company twice, each with a reason, large ones only, and a different set tomorrow
const rows = Object.fromEntries(NSE_SYMBOLS.slice(0, 200).map((s, i) => [s.symbol, { s: s.symbol, n: s.name, mc: i < 150 ? 5e11 - i * 1e9 : 1e9, d: i / 10 - 9 }]));
const lists = Object.fromEntries(["fresh-52-week-highs", "targets-raised", "quality-on-a-dip", "volume-surge", "best-quarter", "promoters-buying", "strength-leaders", "back-to-profit", "profit-sliding", "quality-low-debt"].map((id, k) => [id, NSE_SYMBOLS.slice(k * 3, k * 3 + 40).map((s) => s.symbol)]));
const pick = (asOf: number) => twelveOf({ results: { rows, byScan: lists }, snap: { asOf } } as never);
const a = pick(20_000 * 86_400_000), b = pick(20_001 * 86_400_000);
assert.equal(a.length, 12); assert.equal(new Set(a.map((x) => x.symbol)).size, 12); assert(a.every((x) => x.why && rows[x.symbol].mc >= 1e11)); assert.notDeepEqual(a, b);

console.log(`stories ok: ${told} companies, ${all.rows.length} in the market's year, ${race.rows.length} in the race`);
