// Run: npx tsx scripts/check-market.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import { classify, merge, parseFeed, tidy } from "../lib/announcements";
import { extractSymbols, mentions } from "../lib/mentions";
import { cookieFor, NSE_SITE } from "../lib/nse-site";
import { pack, unpack } from "../lib/snapshot-store";
import { ALL_SECTORS } from "../lib/nse-symbols";
import { PRICE_RULES } from "../lib/price-rules";
import { SCANS, SCAN_GROUPS, styleNamed, toScanRow } from "../lib/scans";
import { ideasAreSound, nextFor } from "../lib/screen-next";
import { FILTERS, FILTER_GROUPS, cleanParams, describe, isActive, screen } from "../lib/screen";
import { afterLastSplit, rate, sparkline, strengthScore, summarise } from "../lib/technical-universe";
import { MIN_CASES, addToRecord, emptyRecord, finishRecord, verdict } from "../lib/track-record";
import { treemap } from "../lib/treemap";
import { summariseWeek, weekHeadline } from "../lib/week";
import { formatMoney } from "../lib/utils";
import { growthText } from "../components/ui/StockCells";

// --- NSE's address is written in one place, and its cookie goes to its own domain only
const naming = ["lib", "app", "components", "scripts"].flatMap((d) => (fs.readdirSync(d, { recursive: true }) as string[]).map((f) => `${d}/${f.replaceAll("\\", "/")}`)).filter((f) => /\.(m?[jt]sx?|mts)$/.test(f) && /https:\/\/www\.nseindia\./.test(fs.readFileSync(f, "utf8")));
assert.deepEqual(naming, ["lib/nse-site.ts"], "use NSE_SITE from lib/nse-site.ts");
assert.deepEqual(cookieFor(`${NSE_SITE}/api/x`, "a=1"), { Cookie: "a=1" });
assert.deepEqual(cookieFor(NSE_SITE.replace("www.", "nsearchives."), "a=1"), { Cookie: "a=1" });
for (const other of ["https://nsearchives.nseindia.com/a.csv", "https://notnseindia.in/a", `${NSE_SITE}.example.com/a`]) assert.deepEqual(cookieFor(other, "a=1"), {}, other);
assert.deepEqual(cookieFor(NSE_SITE, ""), {});

// --- prices after an unadjusted split are kept, the ones before are dropped
const series = (closes: number[]) => ({ closes, volumes: closes.map(() => 1), candles: closes.map((c) => ({ o: c, h: c, l: c, c })), days: closes.map((_, i) => `d${i}`), times: closes.map((_, i) => i) });
assert.deepEqual(afterLastSplit(series([100, 110, 55, 56, 57])).closes, [55, 56, 57]);
assert.deepEqual(afterLastSplit(series([100, 90, 80])).closes, [100, 90, 80]);

// --- stage covers all four quadrants
const line = (f: (i: number) => number) => Array.from({ length: 252 }, (_, i) => f(i));
const stage = (closes: number[]) => summarise(closes, closes.map(() => 1))!.stage;
assert.equal(stage(line((i) => 100 + i)), "rising");
assert.equal(stage(line((i) => 400 - i)), "falling");
assert.equal(stage(line((i) => (i < 248 ? 100 + i : 300))), "weakening");
assert.equal(stage(line((i) => (i < 248 ? 400 - i : 260))), "recovering");
assert.equal(stage(line((i) => 100 + i).slice(0, 100)), null);

// --- strength rating
const ranks = rate(new Map([["a", -5], ["b", 0], ["c", 10], ["d", 50]]));
assert.equal(ranks.get("a"), 1);
assert.equal(ranks.get("d"), 99);
assert(ranks.get("b")! < ranks.get("c")!);
assert.equal(strengthScore([1, 2, 3], 2), null, "too new to rate");
assert.equal(sparkline(line((i) => i + 1)).length, 40);
assert.equal(sparkline(line((i) => i + 1)).at(-1), 252);
assert.deepEqual(sparkline([5, 6]), [5, 6]);

// --- track record: counts, beats and the comparison with any stock
const up = summarise(line((i) => 100 + i), line(() => 1))!;
const draft = emptyRecord();
for (let i = 0; i < MIN_CASES; i++) addToRecord(draft, { t: up, nifty: { r3m: 0, r6m: 0 }, day: 0, stock: i < 60 ? 10 : -10, index: 0 });
const record = finishRecord(draft, 0, 1);
assert.equal(record.any!.beat, 60);
assert.equal(record.scans["steady-uptrend"].n, MIN_CASES);
assert.equal(record.scans["steady-uptrend"].median, 10);
assert.equal(record.scans.oversold, undefined, "no record without cases");
const r = (beat: number) => ({ n: 500, median: 0, beat, low: -1, high: 1 });
assert.match(verdict(r(52), r(50)), /no better than picking any stock/);
assert.match(verdict(r(56), r(50)), /more often/);
assert.match(verdict(r(44), r(50)), /less often/);
for (const id of Object.keys(PRICE_RULES)) assert(SCANS.some((s) => s.id === id), `${id} has a rule but no scan`);
assert(SCANS.every((s) => SCAN_GROUPS.some((g) => g.group === s.group) && s.rule.endsWith(".") && s.finds.endsWith(".")));

// --- screener filters
assert.equal(new Set(FILTERS.map((f) => f.name)).size, FILTERS.length);
assert(FILTERS.every((f) => FILTER_GROUPS.includes(f.group)));
const de = FILTERS.find((f) => f.name === "deMax")!;
assert.equal(isActive(de, "300"), false, "a slider at its end is off");
assert.equal(isActive(de, "50"), true);
assert.equal(isActive(de, "abc"), false);
assert.deepEqual(cleanParams({ roeMin: "18", deMax: 9999, sector: "it", cap: "huge", stage: "rising", nonsense: 4, __proto__: 1 }, ALL_SECTORS), { roeMin: "18", sector: "IT", stage: "rising" });
assert.equal(describe("deMax", "50"), "Debt, as % of equity ≤ 50%");
assert.equal(describe("priceMax", "100"), "Share price ≤ ₹100");
const company = (symbol: string, f: object | null, sector = "IT") => ({ entry: { symbol, name: symbol, exchange: "NSE", sector }, quote: null, fundamentals: f, scorecard: null, signal: null, rangePosition: null }) as never;
const universe = [company("A", { returnOnEquity: 0.25, debtToEquity: 10 }), company("B", { returnOnEquity: 0.1, debtToEquity: 10 }), company("C", { returnOnEquity: 0.3 }), company("D", null)];
const names = (p: Record<string, string>) => screen(universe, null, null, p).map((x) => x.entry.symbol).join("");
assert.equal(names({}), "ABCD");
assert.equal(names({ roeMin: "18" }), "AC");
assert.equal(names({ roeMin: "18", deMax: "50" }), "A", "missing debt does not count as low debt");
assert.equal(names({ sector: "Banks" }), "");

// --- results and table rows
const quarters = [100, -50, 25, 200].map((profit, i) => ({ end: new Date(Date.now() - (3 - i) * 91 * 86_400_000).toISOString().slice(0, 10), sales: 1000 + i, profit }));
const row = toScanRow(company("Q", { quarters }), null, []);
assert.deepEqual(row.qp, [50, -25, 13, 100]);
assert.equal(row.q, quarters[3].end);
const passes = (q: object[]) => SCANS.filter((s) => s.group === "Results" && s.test({ row: company("Q", { quarters: q }), t: null, nifty: null, dv: null })).map((s) => s.id);
assert(passes(quarters).includes("best-quarter"));
assert(passes([quarters[0], quarters[1], quarters[2]]).includes("back-to-profit"));
assert.deepEqual(passes(quarters.map((q) => ({ ...q, end: "2020-03-31" }))), [], "old quarters are not called latest");
assert.equal(formatMoney(4.94e9, "USD"), "US$4.9 bn");
assert.equal(formatMoney(5e9), "₹500 Cr");

assert.deepEqual([growthText(6725), growthText(15), growthText(-40)], ["Over 1,000%", "+15.00%", "-40.00%"]);

// --- treemap fills its box exactly, without overlap
const boxes = treemap([6, 6, 4, 3, 2, 2, 1, 0], (v) => v, { x: 0, y: 0, w: 600, h: 400 });
assert.equal(boxes.length, 7, "zero-sized items are left out");
assert(Math.abs(boxes.reduce((s, b) => s + b.box.w * b.box.h, 0) - 240_000) < 1);
assert(boxes.every((b) => b.box.x >= -0.01 && b.box.y >= -0.01 && b.box.x + b.box.w <= 600.01 && b.box.y + b.box.h <= 400.01));
for (const a of boxes) for (const b of boxes) if (a !== b) assert(a.box.x + a.box.w <= b.box.x + 0.01 || b.box.x + b.box.w <= a.box.x + 0.01 || a.box.y + a.box.h <= b.box.y + 0.01 || b.box.y + b.box.h <= a.box.y + 0.01);
assert.deepEqual(treemap([1], (v) => v, { x: 0, y: 0, w: 0, h: 0 }), []);

// --- announcements
const kind = (s: string, b = "") => classify(s, b);
assert.equal(kind("Trading Window", "closure of trading window for dividend"), null);
assert.equal(kind("Copy of Newspaper Publication", "unaudited financial results"), null);
assert.equal(kind("Bagging/Receiving of orders/contracts", "has received an order worth Rs. 450 crore"), "orders");
assert.equal(kind("Disruption of Operations", "due to fire incident at one of the manufacturing facility"), "trouble");
assert.equal(kind("Dividend", "Board recommends interim dividend"), "payout");
assert.equal(kind("Change in Director(s)", "Resignation of Mr. X as Non-Executive Director"), "people");
assert.equal(kind("Acquisition", "acquisition of 51% stake in Y Ltd"), "deals");
assert.equal(kind("General Updates", "corrigendum to the notice"), null);
assert.equal(tidy("ABC Limited has informed the Exchange regarding 'Order received from NTPC'", "ABC Limited"), "Order received from NTPC");

assert.equal(kind("Action(s) initiated or orders passed", "GST inspection"), "trouble");
const item = (name: string, file: string, body: string, subject: string, date = "20-Dec-2026 19:56:00") => `<item><title>${name}</title><link>https://nsearchives.nseindia.in/corporate/${file}</link><description>${body} |SUBJECT: ${subject}</description><pubDate>${date}</pubDate></item>`;
const feed = parseFeed([
  item("Mahindra &amp; Mahindra Limited", "MNM_20122026_a.pdf", "Mahindra &amp; Mahindra Limited has informed the Exchange about Acquisition of a 10% stake", "Acquisition"),
  item("Unlisted Example Limited", "UNLEX_20122026181526_b.pdf", "Unlisted Example Limited has informed the Exchange about bagging an order worth Rs 20 crore", "General Updates"),
  item("X Limited", "X_20122026_c.pdf", "X Limited has informed the Exchange about Copy of Newspaper Publication", "Copy of Newspaper Publication"),
  "<item><title>Broken</title></item>",
].join(""));
assert.deepEqual(feed.map((a) => [a.symbol, a.kind, a.text]), [["M&M", "deals", "Acquisition of a 10% stake"], ["UNLEX", "orders", "Bagging an order worth Rs 20 crore"]]);
assert.equal(feed[0].at, "2026-12-20T14:26:00.000Z", "feed times are Indian time");
const soon = Date.parse("2026-12-21T00:00:00Z");
assert.equal(merge(feed, feed, soon).length, 2, "the same filing is kept once");
assert.equal(merge(feed, [{ ...feed[0], id: "https://again" }], soon).length, 2, "a refiled notice is kept once");
assert.equal(merge(feed, [], soon + 20 * 86_400_000).length, 0, "old filings are dropped");

assert.equal(tidy("X has informed the Exchange about Disruption of operations (Sub-para 6-Para B)", "X"), "Disruption of operations");
assert.equal(parseFeed(item("Railtel Corporation Of India Limited", "20122026.pdf", "Railtel Corporation Of India Limited has informed the Exchange about Bagging/Receiving of orders/contracts", "x"))[0].symbol, "RAILTEL");

// --- a headline belongs to a company only when it names it
assert.equal(mentions("TCS", "Tata Steel: Caught between upstream and downstream"), false);
assert.equal(mentions("TCS", "TCS to build rental housing portal"), true);
assert.equal(mentions("POLICYBZR", "Shares rise"), false);
assert(extractSymbols("RIL and Tata Motors lead").has("RELIANCE"));
assert.deepEqual(unpack(pack({ a: ["क", 1, null] })), { a: ["क", 1, null] });

// --- the weekly sentence never claims more than the numbers
const week = (nifty: number | null, rose: number) => weekHeadline({ nifty, rose } as never);
assert.equal(week(1.2, 38), "The Nifty rose 1.2% this week, but most stocks fell. 38% of stocks went up.");
assert.equal(week(-0.8, 50), "The Nifty fell 0.8% this week. 50% of stocks went up.");
assert.match(week(null, 50), /not available/);
const w = summariseWeek({ asOf: 0, nifty: { r1w: 1 }, rows: { A: { r1w: 5 }, B: { r1w: -5 } }, history: [] } as never, { rows: { A: { ...row, s: "A", mc: 9e12, sec: "IT" }, B: { ...row, s: "B", mc: 1 } } } as never);
assert.deepEqual([w.up.map((x) => x.s), w.down.map((x) => x.s), w.rose], [["A"], ["A"], 50], "tiny companies stay out of the lists");

// --- investors' rules: each names what it cannot test, and a missing figure never passes
const investors = SCANS.filter((s) => s.group === "Investors"), test = (id: string, f: object, m: object, t: object | null = null, sector = "Pharma") => SCANS.find((s) => s.id === id)!.test({ row: { entry: { symbol: "X", name: "X", sector }, fundamentals: f, metrics: m } as never, t: t as never, nifty: null, dv: null });
assert(investors.length >= 7 && investors.every((s) => s.leaves?.endsWith(".") && !test(s.id, {}, {})));
const cheap = { marketCap: 2_000e7, trailingPE: 14, priceToBook: 1.5, debtToEquity: 40, dividendYield: 0.02 };
assert(test("graham-careful-investor", cheap, {}));
assert(!test("graham-careful-investor", { ...cheap, priceToBook: 1.7 }, {}), "14 x 1.7 is over 22.5");
assert(!test("graham-careful-investor", { ...cheap, trailingPE: -4 }, {}) && !test("graham-careful-investor", cheap, {}, null, "Banks"));
assert(test("lynch-growth-at-a-fair-price", { trailingPE: 18, debtToEquity: 10 }, { profit3: 20 }) && !test("lynch-growth-at-a-fair-price", { trailingPE: 22, debtToEquity: 10 }, { profit3: 20 }));
assert(!test("lynch-growth-at-a-fair-price", { trailingPE: 18, debtToEquity: 10 }, { profit3: 45 }), "growing too fast to last");
assert(test("coffee-can", {}, { roce: 16, sales3: 11, steady: true }) && !test("coffee-can", {}, { roce: 16, sales3: 11, steady: false }));
for (const [said, id] of [["stocks warren buffet would like", "buffett-style-quality"], ["वॉरेन बफेट जैसे शेयर", "buffett-style-quality"], ["Benjamin Graham", "graham-careful-investor"], ["o'neil", "oneil-can-slim"], ["canslim stocks", "oneil-can-slim"], ["coffee can portfolio", "coffee-can"]]) assert.equal(styleNamed(said)?.id, id, said);
for (const said of ["low debt pharma", "stocks near high", "tata coffee", "cheap banks"]) assert.equal(styleNamed(said), null, said);

// --- the next question to ask of a list, always with the count it really leaves
assert(ideasAreSound());
const co = (i: number) => ({ entry: { symbol: `S${i}`, name: `S${i}`, sector: i % 4 ? "IT" : "Pharma" }, quote: null, signal: null, rangePosition: null, scorecard: null, metrics: { roce: i % 30 }, fundamentals: { trailingPE: 10 + (i % 40), earningsGrowth: (i % 50) / 100, debtToEquity: i % 100, marketCap: 1e12 } }) as never;
const all = Array.from({ length: 200 }, (_, i) => co(i)), ask = (p: Record<string, string>) => nextFor(all, screen(all, null, null, p), null, null, p);
const grown = ask({ earnGrowMin: "20" });
assert.equal(grown.narrow.length, 3);
for (const s of grown.narrow) assert.equal(s.count, screen(all, null, null, s.params).length, `${s.key} says what it leaves`);
assert(grown.narrow.every((s) => s.params.earnGrowMin === "20" && s.key !== "earnGrowMin"), "keeps the question already asked and does not ask it again");
assert.equal(grown.narrow[0].key, "deMax", "growth first raises the question of debt here, as there is no yearly record");
assert(!nextFor(all, screen(all, null, null, { rule: "pe < 20" }), null, null, { rule: "pe < 20" }).narrow.some((s) => s.key === "peMax"), "a typed rule counts as asked");
assert.deepEqual(ask({}), { narrow: [], loosen: [], stands: [] });
const tight = ask({ peMax: "11", roceMin: "29", deMax: "5" });
assert(tight.narrow.length === 0 && tight.loosen.length > 0 && tight.loosen.every((s) => s.count === screen(all, null, null, s.params).length && !(s.key in s.params)));
assert(ask({ peMax: "15" }).stands.every((s) => s.endsWith(".")) && !ask({ sector: "Pharma" }).stands.some((s) => s.includes("Pharma")), "never says the obvious");
console.log(`market checks passed (${FILTERS.length} filters, ${SCANS.length} scans)`);
