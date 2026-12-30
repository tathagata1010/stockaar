// The moving pictures: that every dot is accounted for, that a sentence matches its picture,
// and that nothing is drawn outside its stage.
// Run: npx tsx scripts/check-stories.mts
import assert from "node:assert/strict";
import { asColumns, asGroups, asLine, asRing, shareOut, spread, type Look } from "../lib/dots";
import { marketYear } from "../lib/market-year";
import { along, LEVELS, levelOf, SAME, write } from "../lib/market-year-scale";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { sectorRace } from "../lib/sector-race";
import { isLender } from "../lib/company-metrics";
import { asFigure, figureFits, spell } from "../lib/dot-type";
import type { Filed } from "../lib/filed-results";
import type { Concall } from "../lib/guidance/concall";
import type { Owners } from "../lib/owners";
import { atAGlance, QUESTIONS } from "../lib/at-a-glance";
import { clipId, introOf, library, said as aloud, script, spoken, takes } from "../lib/spoken";
import { sounds } from "./voice/sounds";
import { DOTS, lossScene, moneyScene, ownersScene, profitScene, salesScene, verdictScene, withPeaks, yearScene, type Scene } from "../lib/story";
import { businessName, cashChapter, chaptersOf, debtChapter, figureOf, inPlainWords, placeChapter, priceChapter, quarterChapter, tell, todayChapter, upToNow, yearsChapter, type Facts } from "../lib/story-pick";
import { seriesOf, type StockDay, type StockDays } from "../lib/stock-days";
import { twelveOf } from "../lib/twelve";
import type { YearFigures } from "../lib/statements";
import type { ShareholdingBreakdown } from "../lib/xbrl-shp";
import callSeed from "../lib/concall-seed.json";
import filedSeed from "../lib/filed-results-seed.json";
import ownerSeed from "../lib/owners-seed.json";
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
assert.equal(verdictScene(answers)!.says, "1 of 3 looks fine, 1 worth a closer look"); assert.equal(verdictScene([]), null);

// --- the highest and lowest of the year are the real ones
for (const at of [1, 3, 120, 248]) { const list = Array.from({ length: 250 }, (_, i) => (i === at ? 200 : i === at + 1 ? 50 : 100 + (i % 7))), v = withPeaks(list, 100); assert.equal(v.length, 100); assert(Math.max(...v) === 200 && Math.min(...v) === 50, `a peak on day ${at} is lost`); assert.equal(v[0], list[0]); assert.equal(v[99], list[249]); }

// --- a company that has only lost money still has two pictures of its results
assert.match(salesScene([y(24, { sales: 100, profit: -20 }), y(25, { sales: 160, profit: -10 })])!.says, /^Yearly sales grew from ₹100 Cr to ₹160 Cr$/);
assert.match(lossScene([y(24, { sales: 100, profit: -20 }), y(25, { sales: 160, profit: -16 })])!.says, /^For every ₹100 it sold in FY25, it lost ₹10$/); assert.equal(lossScene([y(25, { sales: 100, profit: 5 })]), null);

// --- each company's own story
const at = Date.parse("2026-12-26"), quarters = (p: number[]) => ({ basis: "consolidated", years: [], quarters: ["2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"].map((end, i) => ({ end, s: 500, p: p[i] })) }) as Filed;
const said = (c: { scene: Scene } | null) => c?.scene.says ?? "";
assert.match(said(quarterChapter(quarters([50, 60, 70, 80, 100]), at)), /profit doubled$/); assert.match(said(quarterChapter(quarters([50, 60, 70, 80, -30]), at)), /^It lost ₹30 Cr last quarter$/); assert.match(said(quarterChapter(quarters([-50, 0, 7, 8, 30]), at)), /making money again/);
assert.equal(quarterChapter(quarters([50, 60, 70, 80, 55]), at), null, "an ordinary quarter is not news"); assert.equal(quarterChapter(quarters([50, 60, 70, 80, 100]), Date.parse("2027-08-01")), null, "nor is an old one");
assert.match(said(yearsChapter([y(23, { profit: 10 }), y(24, { profit: 14 }), y(25, { profit: 17 })])), /grown every year since FY23/); assert.match(said(yearsChapter([y(23, { profit: -10 }), y(24, { profit: -4 }), y(25, { profit: 17 })])), /first profit in 3 years/);
assert.match(said(yearsChapter([y(23, { profit: 190, pbt: 250 }), y(24, { profit: 204, pbt: 260 }), y(25, { profit: 347, pbt: 269 }), y(26, { profit: 206, pbt: 280 })])), /without last year's one-off gain/, "a fall from a one-off is not a fall");
assert.match(said(yearsChapter([y(23, { profit: 100, pbt: 130 }), y(24, { profit: 110, pbt: 140 }), y(25, { profit: 240, pbt: 150 })])), /helped by a one-off/, "a one-off is not growth");
assert.doesNotMatch(said(yearsChapter([y(23, { profit: 200, pbt: 150 }), y(24, { profit: 300, pbt: 200 }), y(25, { profit: 440, pbt: 290 })])), /one-off/, "every year is not a one-off");
assert.equal(cashChapter([y(23, { profit: 129, pbt: 261, ocf: 100 }), y(24, { profit: 5378, pbt: 471, ocf: 300 }), y(25, { profit: 388, pbt: 570, ocf: 400 })], false), null, "cash is not measured against a business that was sold");
assert.match(said(debtChapter([y(23, { debt: 1000, equity: 1000 }), y(24, { debt: 600, equity: 1000 }), y(25, { debt: 200, equity: 1000 })], false)), /cut its debt from ₹1,000 Cr to ₹200 Cr/); assert.equal(debtChapter([y(23, { debt: 1000, equity: 100 }), y(24, { debt: 1000, equity: 100 }), y(25, { debt: 1000, equity: 100 })], true), null, "a lender's debt is its business");
assert.match(said(cashChapter([y(23, { profit: 100, ocf: 30 }), y(24, { profit: 100, ocf: 40 }), y(25, { profit: 100, ocf: 20 })], false)), /only ₹30 came in as cash/);
assert.match(said(placeChapter([{ at: 2, of: 34, kind: "work", name: "Banks" }])), /^It is the 2nd largest of 34 banks$/); assert.equal(placeChapter([{ at: 1, of: 2, kind: "work", name: "Ports" }]), null);
assert.equal(businessName("FMCG - Cigarettes"), "cigarettes"); assert.equal(businessName("a) Within India"), "India"); assert.equal(businessName("Speciality Chemicals Segment"), "speciality chemicals"); assert.equal(businessName("CORPORATE/WHOLESALE BANKING"), "corporate and wholesale banking");
// "Near its highest" is about now, not about a week ago, and the latest session counts before the daily file has it.
const climb = days(Array.from({ length: 366 }, (_, i) => 100 + i / 3.65)), end = climb.at(-1)!, next = new Date(Date.parse(end.day) + 86_400_000).toISOString().slice(0, 10), fell = { day: next, move: -11, close: end.close! * 0.89 };
assert.match(said(priceChapter(climb, null)), /doubled|near its highest/); assert.doesNotMatch(said(priceChapter(upToNow(climb, fell), null)), /near its highest/); assert.equal(upToNow(climb, { ...fell, close: 40 }).length, climb.length, "a split is not a fall");
const drop = todayChapter(climb, null, fell)!; assert.match(said(drop), /^It fell 11% on /); assert(drop.scene.kind === "figure" && drop.scene.text === "-11%"); assert.equal(todayChapter(climb, null), null, "a quiet day is not news");
// What a company said about its future is told only when it makes a plain sentence, with the figure it gave.
assert.equal(inPlainWords("FY27 revenue growth guidance 10% to 12%"), "It expects sales growth of 10% to 12% in FY27"); assert.equal(inPlainWords("FY30 revenue target ₹2,200 crores"), "It expects sales of ₹2,200 Cr in FY30"); assert.equal(inPlainWords("International sales to reach 15% of total"), "It expects international sales to reach 15% of total");
for (const no of ["Margin to improve by 50 bps", "Hotel GTV to grow 30%", "If prices fall 5%, volume to grow 8%", "Sales 20% to 25%", "Vision to reach ₹500 crore", "RoE around 13% by year end"]) assert.equal(inPlainWords(no), null, no);
assert.equal(figureOf({ value: "13% to 15%", text: "Sales to grow 13% to 15%" }), "13-15%"); assert.equal(figureOf({ value: "8%", text: "Sales to grow 18% to 20%" }), null, "a figure the sentence does not give"); assert.equal(figureOf({ value: "triple digits", text: "To grow triple digits" }), null);

// --- figures in dots
for (const text of ["+12%", "13-15%", "₹2,200", "₹490", "-7.8%", "42%"]) { assert(figureFits(text), text); for (const [w, h] of [[288, 250], [318, 250], [450, 380], [700, 300]]) for (const way of [-1, 0, 1] as const) { const f = asFigure(text, DOTS, w, h, way, "d1"); assert.equal(f.length, DOTS); inside(f, w, h, `figure ${text}`); } }
assert.equal(spell("₹x"), null); assert(!figureFits("₹1,00,00,000"));

// --- what a voice says
assert.equal(spoken("Yearly profit grew from ₹308 Cr to ₹1.2 lakh Cr"), "Yearly profit grew from 308 crore rupees to 1.2 lakh crore rupees"); assert.equal(spoken("₹10,000 then would be ₹7,998 now"), "10000 rupees then would be 7998 rupees now");
assert.equal(spoken("It sold in FY26"), "It sold in financial year 2026"); assert.equal(spoken("for each ₹1 it earns"), "for each 1 rupee it earns"); assert.equal(spoken("up 2.5% since 6 Jan 2025"), "up 2.5 percent since 6 January 2025"); assert.equal(spoken("-3% & P/E"), "down 3 percent and price to earnings");
const lines = script(verdictScene(answers)!, introOf("Titan Company", "Jewellery and watches")); assert.deepEqual(lines.slice(0, 2), ["This is the story of Titan Company.", "Its line of work: jewellery and watches."]); assert.match(lines.at(-1)!, /not advice/); assert(takes(lines) > 3_000 && takes(lines) < 20_000);
assert.equal(takes(["One."], { [clipId("One.")]: 12 }), 1_460, "a recording's own length counts"); assert.match(clipId("One."), /^[a-z0-9]{6,11}$/);
// Siddhant rounds, and is never far from what the screen shows.
const figure = (line: string) => { const m = line.match(/([\d.]+)(?: (lakh crore|crore|lakh))? /), n = Number(m![1]); return n * (m![2] === "lakh crore" ? 1e5 : 1); }, only = (s: string) => { const all = aloud(s); assert.equal(all.length, 1, s); return all[0]; };
for (let v = 1; v < 100; v++) for (const s of [`The price fell ${v}% in a year`, `It keeps ₹${v} of every ₹100 it sells, about double the usual`, `Its promoters own ${v} of every 100 shares`]) assert(Math.abs(figure(aloud(s)[0].replace("every 100 rupees of sales, it keeps ", "").replace("Out of ", "") + " ") - v) <= 2.5, `${s}: ${aloud(s)[0]}`);
for (let v = 3; v < 1.4e5; v = Math.ceil(v * 1.03)) { const s = v < 1e5 ? `₹${v.toLocaleString("en-IN")} Cr` : `₹${(v / 1e5).toFixed(2)} lakh Cr`, [now, before] = aloud(`July to September brought a profit of ${s}, against a loss of ${s} a year before.`); assert(Math.abs(figure(now) / v - 1) < 0.09, `${s}: ${now}`); if (v < 9e4) assert(Math.abs(figure(before) / v - 1) < 0.19, `${s}: ${before}`); }
for (let v = 700; v < 90_000; v += 137) assert(Math.abs(Number(only(`₹10,000 then would be ₹${v.toLocaleString("en-IN")} now, before dividends.`).match(/about (\d+)/)![1]) / v - 1) < 0.2, String(v));
assert.deepEqual(aloud("Yet yearly profit grew from ₹620 Cr to ₹1,270 Cr"), ["But that is only half the story.", "Yearly profit grew to about 2 times what it was."]); assert.deepEqual(aloud("Each dot is about ₹43 Cr of profit."), []);
assert.equal(only("Its debt grew from ₹1 Cr to ₹900 Cr"), "It used to owe next to nothing."); assert.equal(only("₹66 of every ₹100 it sells comes from OthersDomesticTradedProduct".replace("66", "80").replace("OthersDomesticTradedProduct", "iron ore")), "Most of its sales come from iron ore."); assert.deepEqual(aloud("Growing fastest: OthersDomesticTradedProductAgro, up 54% in a year."), []);
assert.equal(sounds(introOf("H.E.G.")).text, "This is the story of H E G."); assert.equal(sounds(introOf("L&T Finance")).text, "This is the story of L and T Finance."); assert.equal(sounds("The price rose about 85 percent in a year.").text, "The price rose about eighty five percent in a year.");
// The six answers are asked in the order he has recorded them.
const asked = atAGlance({ f: null, m: undefined, t: undefined, lender: false } as unknown as Parameters<typeof atAGlance>[0]).map((a) => a.question); assert.deepEqual(asked, QUESTIONS.filter((q) => asked.includes(q)));
const clips = library(QUESTIONS), sayable = (l: string) => assert.match(sounds(l).text, /^[A-Za-z][A-Za-z ,.:;'’?-]*[.?]$/, `cannot be said: ${l}`); assert(clips.length > 900 && clips.length < 1_600, `${clips.length} sentences`); clips.forEach(sayable); const his = new Set(clips);

// --- the real files: every company, every picture
const file = stockSeed as unknown as StockDays, index = indexSeed as unknown as IndexFile, nifty = { days: index.days, closes: index.rows["nifty-50"].d };
let told = 0;
for (const { symbol } of NSE_SYMBOLS) {
  const s: Scene | null = yearScene(seriesOf(file, symbol), nifty);
  if (!s || s.kind !== "year") continue;
  told++; assert.equal(s.values.length, DOTS); assert.doesNotMatch(s.says + s.note + s.began, /NaN|undefined|Infinity|Invalid/, symbol); s.marks.forEach((m) => assert(m.i >= 0 && m.i < DOTS));
}
assert(told > 700, `only ${told} companies have a year to show`);
// Two companies seldom have the same story: told from the files alone, their openings and their choice of pictures differ.
const openings = new Set<string>(), mixes = new Set<string>(), filedRows = filedSeed as unknown as Record<string, Filed>, callRows = callSeed as unknown as Record<string, Concall>, ownerRows = ownerSeed as unknown as Record<string, Owners>;
for (const e of NSE_SYMBOLS) {
  const f = filedRows[e.symbol], own = (f?.years ?? []).slice(-5).flatMap((p): YearFigures[] => (p.s !== null && p.p !== null ? [{ y: p.end.slice(0, 7), sales: p.s, profit: p.p }] : []));
  const facts: Facts = { name: e.name, lender: isLender(e.sector), series: seriesOf(file, e.symbol), nifty, years: own, filed: f, shareholding: [], owners: ownerRows[e.symbol], call: callRows[e.symbol], places: [], answers: [], now: at }, all = chaptersOf(facts), scenes = tell(facts);
  assert(scenes.length <= 4 && new Set(all.map((c) => c.topic)).size === all.length, e.symbol);
  for (const s of scenes) {
    assert.doesNotMatch(s.says + s.note, /NaN|undefined|null|Infinity|Invalid|\s{2}| ,|\bcr\b/, `${e.symbol}: ${s.says}`); assert(s.says.length <= 90, `${e.symbol}: too long: ${s.says}`);
    if (s.kind === "split") assert.equal(total(s.parts.map((p) => p.n)), 100, `${e.symbol}: ${s.says}`); if (s.kind === "stacks") assert.equal(total(s.stacks.map((k) => k.n)), 100, `${e.symbol}: ${s.says}`); if (s.kind === "figure") assert(figureFits(s.text));
    script(s).forEach((l) => { sayable(l); his.add(l); });
  }
  introOf(e.name).split("\n").forEach((l) => { sayable(l); his.add(l); });
  if (scenes[0]) openings.add(scenes[0].says.replace(/[\d,.]+/g, "#")); mixes.add(all.filter((c) => scenes.some((s) => s.note === c.scene.note)).map((c) => c.topic).join());
}
// Recorded once for everyone, so there must not be too many, and no two may share a name.
assert(his.size < 4_000, `${his.size} sentences to record`); assert.equal(new Set([...his].map(clipId)).size, his.size);
assert(openings.size > 60 && mixes.size > 15, `only ${openings.size} openings and ${mixes.size} mixes`);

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
