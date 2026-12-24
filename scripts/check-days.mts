// The daily files from NSE and everything worked out from them: indices, delivery, mood,
// rotation, valuation, ETFs, candle shapes and drawn shapes.
// Run: npx tsx scripts/check-days.mts
import assert from "node:assert/strict";
import { hasArt } from "../components/scans/ScanArt";
import { candlesAt, type Candle } from "../lib/candles";
import { ETFS, etfRows, readEtfList } from "../lib/etfs";
import { addIndexDay, bandOf, change, emptyIndexFile, indexGroup, indexName, indexSlug, MOOD_BANDS, moodHistory, moodRecord, priceBand, quadrantOf, readIndexFile, recordOf, returnsOf, rotation, valuation, type IndexFile } from "../lib/index-days";
import { fileSlug, indexHref, movedTo } from "../lib/index-links";
import { indicesOf, membersOf } from "../lib/index-members";
import { readIndexQuote } from "../lib/market";
import { daysAfter } from "../lib/market-days";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { SCANS } from "../lib/scans";
import { ALIKE, findMatches, loadPack, packCloses, PRESETS, readShape, shapeRecord, writeShape } from "../lib/shapes";
import { addStockDay, deliveryAt, emptyStockDays, gapsIn, isoDay, KEEP_DAYS, levelsOf, packNumber, seriesOf, sincePartingOf, splitFactor, splitsByDay, unpackNumber, type StockDays } from "../lib/stock-days";
import { fillDays } from "../lib/technical-universe";
import { DELIVERY_RULES, UNUSUAL, volumeView } from "../lib/volume-view";
import etfSeed from "../lib/etf-days-seed.json";
import indexSeed from "../lib/index-days-seed.json";
import stockSeed from "../lib/stock-days-seed.json";

const close = (a: number | null | undefined, b: number, by = 1e-3) => assert(a != null && Math.abs(a / b - 1) < by, `${a} should be about ${b}`);

// --- the day's change is the one Yahoo states, never worked out from its "previous close",
// which goes back two sessions when it has missed one (Nifty, 23 December 2026)
const nifty = readIndexQuote("Nifty 50", "^NSEI", { regularMarketPrice: 25526, regularMarketPreviousClose: 25728.6, chartPreviousClose: 25728.6, regularMarketChange: 60.8 })!;
assert.equal(nifty.changePct.toFixed(2), "0.24");
assert.equal(nifty.previousClose.toFixed(1), "25465.2");
assert.equal(readIndexQuote("Nifty 50", "^NSEI", { regularMarketPrice: 25526, regularMarketPreviousClose: 25728.6 }), null, "no stated change, no guess");

// --- numbers survive packing
for (const v of [0.05, 1.23, 99.95, 2500, 148_000]) close(unpackNumber(packNumber(v, 3), 3), v, 2e-5);
for (const v of [0.4, 100, 85_000]) close(unpackNumber(packNumber(v, 2), 2), v, 2e-3);
assert.equal(unpackNumber(packNumber(null, 3), 3), null);

// --- splits and bonuses, in NSE's own words
close(splitFactor("Bonus 1:1"), 0.5);
close(splitFactor("Bonus 3:1"), 0.25);
close(splitFactor("Face Value Split (Sub-Division) - From Rs 10/- Per Share To Rs 2/- Per Share"), 0.2);
close(splitFactor("Face Value Split (Sub-Division) - From Rs 2/- Per Share To Re 1/- Per Share"), 0.5);
assert.equal(splitFactor("Interim Dividend - Rs 11 Per Share"), null);
assert.equal(splitFactor("Rights 1:5 @ Premium Rs 100/-"), null);
const both = splitsByDay([{ symbol: "A", exDate: "23-Dec-2026", subject: "Bonus 3:1" }, { symbol: "A", exDate: "23-Dec-2026", subject: "Face Value Split (Sub-Division) - From Rs 10/- Per Share To Rs 2/- Per Share" }, { symbol: "A", exDate: "23-Dec-2026", subject: "Bonus 3:1" }]);
close(both.get("2026-12-23")!.get("A"), 0.05);

// --- one session at a time
const head = "SYMBOL, SERIES, DATE1, PREV_CLOSE, OPEN_PRICE, HIGH_PRICE, LOW_PRICE, LAST_PRICE, CLOSE_PRICE, AVG_PRICE, TTL_TRD_QNTY, TURNOVER_LACS, NO_OF_TRADES, DELIV_QTY, DELIV_PER";
const crowd = Array.from({ length: 600 }, (_, i) => `X${i}, EQ, d, 1, 1, 1, 1, 1, 10, 1, 1, 50, 1, 1, 40`);
const dayFile = (rows: string[]) => [head, ...rows, ...crowd].join("\n");
const sd = emptyStockDays();
assert(addStockDay(sd, "2026-01-01", dayFile(["A, EQ, d, 1, 1, 1, 1, 1, 200, 1, 1, 400, 1, 1, 60", "B, BE, d, 1, 1, 1, 1, 1, 30, 1, 1, 20, 1, 1, -", "A, N1, d, 1, 1, 1, 1, 1, 999, 1, 1, 1, 1, 1, 1"]), ["A", "B", "C"]));
assert(!addStockDay(sd, "2026-01-01", dayFile([]), ["A"]), "the same day twice changes nothing");
assert(!addStockDay(sd, "2026-01-02", [head, "A, EQ, d, 1, 1, 1, 1, 1, 200, 1, 1, 400, 1, 1, 60"].join("\n"), ["A"]), "a cut-off file is not a session");
assert(!addStockDay(sd, "2026-01-02", dayFile(["A, EQ, 01-Jan-2026, 1, 1, 1, 1, 1, 200, 1, 1, 400, 1, 1, 60"]), ["A"]), "a holiday's file that repeats the last session is not a session");
assert.deepEqual([isoDay("23-Dec-2026"), isoDay("05-01-2026"), isoDay("d")], ["2026-12-23", "2026-01-05", null]);
assert(addStockDay(sd, "2026-01-02", dayFile(["A, EQ, d, 1, 1, 1, 1, 1, 104, 1, 1, 500, 1, 1, 70", "C, EQ, d, 1, 1, 1, 1, 1, 5, 1, 1, 5, 1, 1, 5"]), ["A", "B", "C"], new Map([["A", 0.5]])));
close(seriesOf(sd, "A")[0].close, 100); close(seriesOf(sd, "A")[1].close, 104);
assert.equal(seriesOf(sd, "A")[1].delivery, 70);
assert.equal(seriesOf(sd, "B")[0].delivery, 100, "BE shares can only be bought to keep");
assert.equal(seriesOf(sd, "B")[1].close, null);
assert.deepEqual(seriesOf(sd, "C").map((d) => d.close === null), [true, false]);
assert.deepEqual(daysAfter("2026-12-21", Date.parse("2026-12-23T10:00:00Z")), ["2026-12-22", "2026-12-23"]);

// --- delivery against the 20 sessions before
const days = Array.from({ length: 30 }, (_, i) => ({ day: `d${i}`, close: 100, traded: 200, delivery: 40 }));
const kept = deliveryAt([...days, { day: "now", close: 103, traded: 600, delivery: 60 }])!;
close(kept.keptTimes, 4.5); close(kept.tradedTimes, 3); close(kept.move, 3); assert.equal(kept.usualShare, 40);
assert.equal(deliveryAt(days.slice(0, 15)), null);

// --- levels, highest first, with the day a high was set
const rise = Array.from({ length: 252 }, (_, i) => ({ day: `d${i}`, close: i + 1, traded: 1, delivery: 1 }));
assert.deepEqual(levelsOf(rise).map((l) => [l.id, l.value]), [["high", 252], ["a20", 242.5], ["a50", 227.5], ["a200", 152.5], ["low", 1]]);
assert.equal(levelsOf(rise)[0].day, "d251");
assert.deepEqual(levelsOf(rise.slice(0, 60)).map((l) => l.id), ["high", "a20", "a50", "low"], "too new for a 200-day average");
const parted = [...rise.map((d) => ({ ...d, close: d.close + 1000 })), ...rise.slice(0, 40).map((d) => ({ ...d, close: 300 + d.close }))];
assert.deepEqual(levelsOf(parted).map((l) => [l.name, l.value]).filter(([n]) => /demerger/.test(String(n))), [["High since the demerger", 340], ["Low since the demerger", 301]]);

// --- index names over the years, and what is left out
assert.equal(indexName("CNX Nifty Junior".replace("Nifty Junior", "Auto")), "Nifty Auto");
assert.equal(indexName("NIFTY BANK").toLowerCase(), "nifty bank");
assert.equal(indexSlug("Nifty Oil & Gas"), "nifty-oil-and-gas");
assert.equal(indexGroup("Nifty 10 yr Benchmark G-Sec"), null);
assert.equal(indexGroup("Nifty50 PR 2x Leverage"), null);
assert.equal(movedTo("nifty-bank"), "/indices/bank-nifty"); assert.equal(indexHref("nifty-bank"), "/indices/bank-nifty"); assert.equal(fileSlug("bank-nifty"), "nifty-bank");
const ih = "Index Name,Index Date,Open Index Value,High Index Value,Low Index Value,Closing Index Value,Points Change,Change(%),Volume,Turnover (Rs. Cr.),P/E,P/B,Div Yield";
const idxFile = (n: number, vix = 13) => [ih, `Nifty 50,d,1,1,1,${n},1,1,1,1,20.5,3.1,1.2`, `India VIX,d,1,1,1,${vix},1,1,1,1,-,-,-`, ...["Auto", "Bank", "IT", "Media", "Metal", "Pharma", "Realty", "FMCG", "Energy"].map((s) => `Nifty ${s},d,1,1,1,${n * 2},1,1,1,1,-,-,-`), "Nifty 50 Futures Index,d,1,1,1,5,1,1,1,1,-,-,-"].join("\n");
assert.equal(readIndexFile(idxFile(100)).rows.size, 10); assert.equal(readIndexFile(idxFile(100, 17)).vix, 17);
const f = emptyIndexFile();
for (const [d, n] of [["2026-12-14", 100], ["2026-12-18", 104], ["2026-12-21", 106], ["2026-12-22", 105]] as const) assert(addIndexDay(f, d, idxFile(n)));
assert.deepEqual(f.days, ["2026-12-14", "2026-12-18", "2026-12-21", "2026-12-22"]);
assert.deepEqual(f.weeks, ["2026-12-18", "2026-12-22"], "a week keeps its latest reading");
assert.deepEqual(f.rows["nifty-50"].w, [104, 105]); assert.deepEqual(f.rows["nifty-50"].pe, [20.5, 20.5]);
assert(!addIndexDay(f, "2026-12-21", idxFile(1)));
assert(!addIndexDay(f, "2026-12-25", idxFile(1).replaceAll(",d,", ",24-12-2026,")));
close(change([100, 110], 1), 10);

// --- a session Yahoo left out is put back in its place
const s = { days: ["2026-12-18", "2026-12-23"], times: [1, 3], closes: [10, 12], volumes: [5, 5], candles: [] as Candle[] };
assert.deepEqual(fillDays(s, [{ day: "2026-12-17", close: 9 }, { day: "2026-12-22", close: 11 }, { day: "2026-12-23", close: 99 }]).closes, [10, 11, 12]);
assert.equal(fillDays(s, []), s);

// --- quadrants, bands, records
assert.deepEqual([quadrantOf(1, 1), quadrantOf(1, -1), quadrantOf(-1, 1), quadrantOf(-1, -1)], ["leading", "weakening", "improving", "lagging"]);
for (let i = 0; i <= 100; i++) assert(bandOf(i), `no band for ${i}`);
assert.equal(MOOD_BANDS.length, 5);
assert.deepEqual([priceBand(10), priceBand(50), priceBand(90)], ["low", "usual", "high"]);
assert.equal(recordOf(Array.from({ length: 19 }, () => 1)), null, "too few cases to say anything");
const rec = recordOf([...Array(30).fill(2), ...Array(10).fill(-3)])!; assert.equal(rec.up, 75); assert.equal(rec.median, 2);

// --- candle shapes
const flat = (c: number): Candle => ({ o: c, h: c * 1.01, l: c * 0.99, c });
const fall = Array.from({ length: 9 }, (_, i) => { const o = 110 - i * 1.5; return { o, h: o * 1.002, l: (o - 1.4) * 0.998, c: o - 1.4 }; });
const lastFall = fall.at(-1)!.c, climb = fall.map((d) => ({ o: 200 - d.o, h: 200 - d.l, l: 200 - d.h, c: 200 - d.c })), lastClimb = climb.at(-1)!.c;
assert(candlesAt([...fall, { o: lastFall - 0.2, h: lastFall + 2.5, l: lastFall - 0.4, c: lastFall + 2.2 }]).includes("bullish-engulfing"));
assert(candlesAt([...climb, { o: lastClimb + 0.2, h: lastClimb + 0.4, l: lastClimb - 2.5, c: lastClimb - 2.2 }]).includes("bearish-engulfing"));
assert(candlesAt([...fall, { o: lastFall, h: lastFall + 0.3, l: lastFall - 4, c: lastFall + 0.2 }]).includes("hammer"));
assert(candlesAt([...climb, { o: lastClimb, h: lastClimb + 4, l: lastClimb - 0.3, c: lastClimb - 0.2 }]).includes("shooting-star"));
assert.deepEqual(candlesAt(Array.from({ length: 12 }, () => flat(100))), [], "nothing happened, nothing found");
assert.deepEqual(candlesAt([...fall.slice(0, 5), { o: 0, h: 0, l: 0, c: 100 }, ...fall.slice(5)]), [], "a day without its open says nothing");

// --- drawn shapes
for (const p of PRESETS) { const back = readShape(writeShape(p.line))!; assert.equal(back.length, 24); }
for (const bad of [null, "", "zzz", "a".repeat(24), "<script>alert(1)</script>"]) assert.equal(readShape(bad), null);
const wave = (g: (t: number) => number) => packCloses(Array.from({ length: 252 }, (_, i) => g(i / 251)))!;
const pack = loadPack({ days: Array.from({ length: 252 }, (_, i) => `d${i}`), market: wave((t) => 100 + t), stocks: [{ s: "VEE", n: "V", g: "IT", big: true, ...wave((t) => 60 + 80 * Math.abs(t - 0.5)) }, { s: "UP", n: "Up", g: "IT", big: false, ...wave((t) => 50 + 60 * t) }] });
const v = findMatches(pack, PRESETS.find((p) => p.id === "v")!.line, "1y");
assert.equal(v[0].s, "VEE"); assert(v[0].match > 90);
assert.equal(findMatches(pack, PRESETS.find((p) => p.id === "climb")!.line, "1y")[0].s, "UP");
assert.deepEqual(findMatches(pack, PRESETS[0].line, "1y", { bigOnly: true }).map((m) => m.s).filter((x) => x === "UP"), []);
assert(ALIKE > 0.8 && shapeRecord(pack, PRESETS[0].line, "1m"));

// --- ETFs by what they hold
const etfs = readEtfList(["Symbol,Underlying,SecurityName,DateofListing,MarketLot,ISINNumber,FaceValue,Type,Key", "GOLDBEES,Gold,Nippon,19-Mar-07,1,INF,1,COMMODITY,Gold", "NIFTYBEES,Nifty 50,Nippon,08-Jan-02,1,INF,1,EQUITY,NIFTY 50", "LIQUIDBEES,x,Nippon,01-Jul-03,1,INF,1000,DEBT,Overnight Rate"].join("\n"));
assert.deepEqual(etfs.map((e) => [e.s, e.k, e.t, e.y]), [["GOLDBEES", "Gold and silver", "Gold", 2007], ["NIFTYBEES", "Shares", "Nifty 50", 2002], ["LIQUIDBEES", "Bonds and cash", "Overnight and liquid", 2003]]);

// --- every scan can be told apart by its picture
assert.deepEqual(SCANS.filter((x) => !hasArt(x.id)).map((x) => x.id), []);

/* ---------- The files that ship ---------- */

const file = indexSeed as unknown as IndexFile, stocks = stockSeed as unknown as StockDays, funds = etfSeed as unknown as StockDays;
assert.equal(stocks.days.length, KEEP_DAYS);
assert(Object.keys(stocks.rows).length >= 740 && file.weeks.length > 500 && file.weeks[0] < "2016-02-01");
/** Longest real closure is four days over a weekend with holidays. More means a session is missing. */
for (const list of [stocks.days, file.days]) for (let i = 1; i < list.length; i++) assert(Date.parse(list[i]) - Date.parse(list[i - 1]) <= 5 * 86_400_000, `sessions missing before ${list[i]}`);
assert.deepEqual(file.days.slice(-250), stocks.days.slice(-250), "both files hold the same sessions");
for (const [slug, r] of Object.entries(file.rows)) { assert.equal(r.d.length, file.days.length, slug); assert.equal(r.w.length, file.weeks.length, slug); assert.equal(r.pe.length, file.weeks.length, slug); }
const at = (d: string) => file.days.indexOf(d);
assert.equal(file.rows["nifty-50"].d[at("2026-12-22")]?.toFixed(1), "25465.2"); assert.equal(file.rows["nifty-50"].d[at("2026-12-23")], 25526);
for (const [slug, n] of [["nifty-50", 50], ["nifty-next-50", 50], ["nifty-100", 100], ["nifty-500", 500], ["nifty-it", 10]] as const) assert(Math.abs(membersOf(slug).length - n) <= 2, `${slug} holds ${membersOf(slug).length}`);
const listed = new Set(NSE_SYMBOLS.map((x) => x.symbol));
assert(membersOf("nifty-50").every((x) => listed.has(x)), "every Nifty 50 company is covered");
assert(membersOf("nifty-500").filter((x) => listed.has(x)).length >= 480);
assert(indicesOf("TCS", file).some((i) => i.slug === "nifty-it") && indicesOf("TCS", file)[0].group === "Main");
assert.deepEqual(indicesOf("NOSUCH", file), []);
const moods = moodHistory(file); assert(moods.length > 400 && moods.every((m) => m.mood.score >= 0 && m.mood.score <= 100));
const crash = moods.filter((m) => m.week >= "2020-03-15" && m.week <= "2020-04-05"); assert(crash.length && crash.every((m) => m.mood.score < 20), "March 2020 must read as fear");
assert(moodRecord(file, moods).any);
const spots = rotation(file, "Sectors"); assert(spots.length >= 12 && new Set(spots.map((x) => x.slug)).size === spots.length);
const pe = valuation(file, "nifty-50")!; assert(pe.low <= pe.mid && pe.mid <= pe.high && pe.place >= 0 && pe.place <= 100 && pe.pe > 10 && pe.pe < 40);
assert(returnsOf(file, "nifty-500").y1 !== null);
const rows = etfRows(funds, (x) => (file.rows[x] ? returnsOf(file, x).y1 : null)); assert(ETFS.length > 300 && rows.length > 250);
const bees = rows.find((r) => r.s === "NIFTYBEES")!; assert.equal(bees.index, "nifty-50"); assert(Math.abs(bees.gap!) < 3, "an index fund stays near its index");
const view = volumeView(stocks, file);
assert(Object.values(view.events).flat().every((e) => e.times >= UNUSUAL && e.move > -40)); assert(view.record.any && Object.keys(view.latest).length > 700);
assert(Object.keys(DELIVERY_RULES).every((id) => SCANS.some((x) => x.id === id)), "each delivery rule has its scan");
// --- without NSE's list, the stocks to ask Yahoo about: only those that opened far from their last close
{
  const held: StockDays = { days: ["2026-12-22"], rows: { HALF: { c: packNumber(200, 3), v: "", d: "" }, TENTH: { c: packNumber(110, 3), v: "", d: "" }, CALM: { c: packNumber(100, 3), v: "", d: "" }, OTHER: { c: packNumber(100, 3), v: "", d: "" } } };
  const csv = ["SYMBOL, SERIES, DATE1, PREV_CLOSE, OPEN_PRICE", "HALF, EQ, 23-Dec-2026, 200, 101", "TENTH, BE, 23-Dec-2026, 110, 100.5", "CALM, EQ, 23-Dec-2026, 100, 95", "OTHER, EQ, 23-Dec-2026, 100, 50", "HALF, N1, 23-Dec-2026, 100, 10"].join("\n");
  const gaps = gapsIn(held, csv, ["HALF", "TENTH", "CALM", "NEW"]);
  assert.deepEqual([...gaps.keys()], ["HALF", "TENTH"]); close(gaps.get("HALF"), 0.505);
}
// A split left in would show as a fall of 45% or more in one day.
const cliffs = Object.keys(stocks.rows).flatMap((sym) => { const c = seriesOf(stocks, sym); return c.flatMap((d, i) => (i && d.close && c[i - 1].close && d.close / c[i - 1].close! < 0.55 ? [`${sym} ${d.day}`] : [])); });
console.log(`one-day falls over 45% (business split off, or a split missed): ${cliffs.join(", ") || "none"}`);
assert(cliffs.length <= 12);
// Their yearly range starts on the day of the demerger; everyone else keeps the exchange's figures.
{
  const { yearRange } = await import("../lib/year-range");
  const split = await yearRange("VEDL", { yearLow: 221, yearHigh: 795, lastPrice: 222.8 });
  assert(split?.since === "2026-04-30" && split.high < 400 && split.low <= 222.8, JSON.stringify(split));
  assert.deepEqual(await yearRange("TCS", { yearLow: 1900, yearHigh: 3300, lastPrice: 2500 }), { low: 1900, high: 3300, since: null });
  // Yahoo left yesterday out of the yearly high after a split; yesterday's close is known, so it counts.
  assert.equal((await yearRange("TCS", { yearLow: 1430.5, yearHigh: 3135, lastPrice: 2920, change: -350, dayHigh: 3135, dayLow: 2895 }))?.high, 3270);
  assert.equal(sincePartingOf(seriesOf(stocks, "TCS")), null);
}
console.log("All day checks passed");
