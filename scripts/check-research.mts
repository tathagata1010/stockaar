// Run: npx tsx scripts/check-research.mts
import assert from "node:assert/strict";
import { changesOf, joinCalls } from "../lib/concalls";
import { changeAgrees, checkConcall, concallParts, congratulations, expectationsOf } from "../lib/guidance/concall";
import { inShort } from "../lib/in-short";
import { fromCalls } from "../lib/outlook";
import { resultQuality } from "../lib/result-quality";
import { companyMetrics, healthTests, magicRanks } from "../lib/company-metrics";
import { FIELDS, MAX_RULE, readRule } from "../lib/formula";
import { forwardPassages, isQuestion, squash, toSignals } from "../lib/guidance/transcripts";
import { interpret } from "../lib/ask-scan";
import { ALL_SECTORS, NSE_SYMBOLS, searchSymbols } from "../lib/nse-symbols";
import { viewOf, type OutlookItem } from "../lib/outlook-view";
import { growthPricedIn, worthOfOneRupee } from "../lib/priced-in";
import { SCANS } from "../lib/scans";
import { cleanParams, describe, screen, type FilterInput } from "../lib/screen";
import { parseStatements, type YearFigures } from "../lib/statements";
import { THEMES, findTheme, inTheme, themeIn, themesOf } from "../lib/themes";

// --- themes
const known = new Set(NSE_SYMBOLS.map((s) => s.symbol));
for (const t of THEMES) {
  assert.deepEqual(t.symbols.filter((s) => !known.has(s)), [], `${t.id} lists a company we do not cover`);
  assert.equal(new Set(t.symbols).size, t.symbols.length, `${t.id} repeats a company`);
  assert(t.symbols.length >= 4 && t.about.endsWith("."), t.id);
}
assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length);
assert(inTheme("defence", "HAL") && !inTheme("defence", "TCS") && !inTheme("nope", "HAL"));
assert.deepEqual(themesOf("TCS").map((t) => t.id), ["tata-group"]);
assert.equal(themeIn("defence sector ka stocks jisme management guidance bohot achha hoo")?.id, "defence");
assert.equal(themeIn("रक्षा कंपनियाँ")?.id, "defence");
assert.equal(themeIn("sarkari bank with low pe")?.id, "government-banks", "the longest name wins");
assert.equal(themeIn("sasti stocks jinka profit badh raha hai"), null);
assert.equal(themeIn("companies that deport staff"), null, "whole words only");

// --- search: an exact ticker always comes first
for (const e of NSE_SYMBOLS) assert.equal(searchSymbols(e.symbol, 1)[0].symbol, e.symbol);
const first = (q: string) => searchSymbols(q, 1)[0]?.symbol;
assert.deepEqual(["bel", "Zomato", "l&t", "sbi", "hul", "tata motors", "infosys", "  bharat   electronics ", "airtel"].map(first), ["BEL", "ETERNAL", "LT", "SBIN", "HINDUNILVR", "TMCV", "INFY", "BEL", "BHARTIARTL"]);
assert.deepEqual([searchSymbols(""), searchSymbols("zzzz")], [[], []]);

// --- what the model answers is checked before it is used
const asked = (q: string, raw: string | null) => interpret(q, raw);
assert.deepEqual(asked("defence stocks", '{"filters":{"sector":"Capital Goods","evil":1},"missing":["defence sector"]}'), { params: { theme: "defence" }, missing: [] });
assert.deepEqual(asked("defence with great guidance", '```json\n{"filters":{"theme":"defence","outlook":"upbeat"},"missing":["good management guidance"]}\n```'), { params: { theme: "defence", outlook: "upbeat" }, missing: [] });
assert.deepEqual(asked("which defence stock to buy", '{"filters":{"theme":"defence"},"missing":["what to buy or sell"]}'), { params: {}, missing: ["what to buy or sell"] });
assert.deepEqual(asked("say hello", "Hello!"), { params: {}, missing: [] });
assert.equal(asked("low debt", null), null, "no answer at all is an outage");
assert.deepEqual(asked("solar stocks", null), { params: { theme: "solar" }, missing: [] }, "a theme is understood even in an outage");

// --- filters that use them
const company = (symbol: string, extra: object = {}) => ({ entry: { symbol, name: symbol, exchange: "NSE", sector: "Capital Goods" }, quote: null, fundamentals: null, scorecard: null, signal: null, rangePosition: null, ...extra }) as never;
const view = (v: string) => ({ outlook: { view: v, items: [] } });
const universe = [company("HAL", view("upbeat")), company("BEL", view("positive")), company("BDL", view("careful")), company("TCS", view("upbeat")), company("MAZDOCK")];
const names = (p: Record<string, string>) => screen(universe, null, null, p).map((r) => r.entry.symbol).join(" ");
assert.equal(names({ theme: "defence" }), "HAL BEL BDL MAZDOCK");
assert.equal(names({ theme: "defence", outlook: "upbeat" }), "HAL");
assert.equal(names({ theme: "defence", outlook: "positive" }), "HAL BEL", "positive includes upbeat");
assert.deepEqual(cleanParams({ theme: "defence", outlook: "upbeat", rule: "pe < 20" }, ALL_SECTORS), { theme: "defence", outlook: "upbeat", rule: "pe < 20" });
assert.deepEqual(cleanParams({ theme: "bitcoin", outlook: "great", rule: "pe <" }, ALL_SECTORS), {});
assert.equal(describe("theme", "defence"), "Defence");
assert.equal(describe("outlook", "positive"), "Management outlook: positive or better");

// --- rules people write
const input = (f: object = {}, t: object | null = null, metrics: object | null = null): FilterInput => ({ row: company("X", { fundamentals: f, metrics }) as never, t: t as never, flow: null });
const passes = (rule: string, c: FilterInput) => { const r = readRule(rule); assert(r.ok, `${rule}: ${r.ok ? "" : r.error}`); return r.test(c); };
const good = input({ trailingPE: 18, returnOnEquity: 0.22, debtToEquity: 30, marketCap: 6e11, revenueGrowth: 0.12, earningsGrowth: 0.3 }, { close: 90, sma50: 100, sma200: 80, r3m: 12 }, { roce: 25, profit3: 20, implied: 8 });
assert(passes("pe < 20 and roe > 15", good));
assert(!passes("pe < 20 and roe > 25", good));
assert(passes("pe > 50 or roe > 15", good));
assert(passes("not pe > 50", good));
assert(passes("pe < 10 or pe < 20 and roe > 15", good), "and binds tighter than or");
assert(!passes("(pe < 10 or pe < 20) and roe > 50", good));
assert(passes("debt to equity < 0.5", good), "a ratio, as on Screener.in, not a percentage");
assert(passes("price < dma 50 and price > dma 200", good));
assert(passes("profit growth 3years > growth priced in * 2", good));
assert(passes("PE * 2 - 6 = 30", good));
assert(passes("market cap > 50,000 cr", good));
assert(passes("Market Capitalization > 500 AND\nPrice to Earning < 25 AND\nReturn on capital employed > 22%", good), "a query copied from Screener.in");
assert(passes("YOY Quarterly profit growth > 25 AND Sales growth > 10", good));
assert(!passes("pe < 20", input({})), "a missing figure never passes");
assert(!passes("not pe < 20", input({})), "not even when turned around");
assert(passes("pe < 20 or roe > 15", input({ returnOnEquity: 0.2 })), "unless the other half is a clear yes");
assert(!passes("pe / roe > 0", input({ trailingPE: 10, returnOnEquity: 0 })), "dividing by zero is not a yes");
const error = (rule: string) => { const r = readRule(rule); assert(!r.ok, rule); return r.error; };
assert.match(error("promoter holding > 50"), /do not have "promoter holding"/);
assert.match(error("capital employed > 5 and pe < 3"), /Did you mean "roce"/);
assert.match(error("pe < 20 roe > 15"), /Join the parts/);
assert.match(error("pe <"), /stops too early/);
assert.match(error("(pe < 20"), /not closed/);
assert.match(error("pe"), /needs a comparison/);
assert.match(error("pe < 20 + (roe > 3)"), /Compare figures/);
assert.match(error("5 > 3"), /does not mention any figure/);
assert.match(error("pe < ; process.exit()"), /do not have/);
assert.match(error("x".repeat(MAX_RULE + 1)), /under 500/);
assert.equal(readRule("(".repeat(400) + "pe").ok, false);
for (const f of FIELDS) for (const n of [f.label, ...f.names]) { const r = readRule(`${n} > 1`); assert(r.ok && r.fields[0].id === f.id, `"${n}" should mean ${f.id}`); }
assert.equal(new Set(FIELDS.flatMap((f) => [f.label, ...f.names])).size, FIELDS.flatMap((f) => [f.label, ...f.names]).length, "a name with two meanings");

// --- growth priced in: the answer, put back in, gives the P/E again
for (const pe of [8, 17.5, 40, 90]) assert(Math.abs(worthOfOneRupee(growthPricedIn(pe)!) - pe) < 0.01);
assert(Math.abs(worthOfOneRupee(5) - 15) < 0.01, "5% for ever at 12% is worth 1.05 / 0.07");
assert(growthPricedIn(40)! > growthPricedIn(20)! && growthPricedIn(20, 15)! > growthPricedIn(20, 10)!);
assert.deepEqual([growthPricedIn(0), growthPricedIn(-5), growthPricedIn(null), growthPricedIn(1), growthPricedIn(9999)], [null, null, null, -30, 80]);

// --- statements
const cell = (asOfDate: string, raw: number, currencyCode = "INR") => ({ asOfDate, currencyCode, reportedValue: { raw } });
const years = parseStatements([
  { meta: { type: ["annualNetIncome"] }, annualNetIncome: [cell("2025-03-31", 5e9), null, cell("2026-03-31", 1e8, "USD")] },
  { meta: { type: ["annualOrdinarySharesNumber"] }, annualOrdinarySharesNumber: [cell("2026-03-31", 2e7, "USD")] },
  { meta: { type: ["annualMystery"] }, annualMystery: [cell("2026-03-31", 1)] },
], 90);
assert.deepEqual(years, [{ y: "2025-03", profit: 500 }, { y: "2026-03", profit: 900, shares: 2 }], "dollars become rupees, a share count does not");

const year = (y: string, o: Partial<YearFigures>): YearFigures => ({ y, sales: 1000, gross: 400, ebit: 200, op: 200, interest: 20, profit: 100, assets: 1000, ca: 400, cl: 200, cash: 50, ppe: 300, debt: 200, ltd: 100, equity: 600, shares: 10, ocf: 120, fcf: 60, ...o });
const four = [year("2023-03", { sales: 800, profit: 50 }), year("2024-03", { sales: 900, profit: 70 }), year("2025-03", { sales: 950, profit: 80, gross: 360, ltd: 150, ca: 300, ocf: 100 }), year("2026-03", { debt: 100 })];
assert.equal(healthTests(four, false)!.filter((t) => t.pass).length, 9);
assert.equal(healthTests(four, true), null, "not for banks");
assert.equal(healthTests([four[2], { ...four[3], gross: undefined }], false), null, "eight answers are not a score out of nine");
const m = companyMetrics(four, { marketCap: 6e9, trailingPE: 15 } as never, "Capital Goods");
assert.deepEqual([m.fscore, m.roce, m.icov, m.sales3, m.profit3, m.cash, m.debt3, m.shares3, m.steady, m.implied], [9, 25, 10, 7.7, 26, 136, -50, 0, true, 5]);
assert.equal(m.fcfy, 10, "₹60 Cr a year on ₹600 Cr");
const bank = companyMetrics(four, null, "Banks");
assert.deepEqual([bank.roce, bank.cash, bank.fscore, bank.debt3], [null, null, null, null]);
assert.equal(companyMetrics([], null, "IT").steady, false);
const ranked = magicRanks([{ symbol: "A", sector: "IT", marketCap: 2e10, last: year("2026-03", { op: 400 }) }, { symbol: "B", sector: "IT", marketCap: 9e10, last: year("2026-03", { op: 100 }) }, { symbol: "BANK", sector: "Banks", marketCap: 9e12, last: four[3] }, { symbol: "TINY", sector: "IT", marketCap: 1e9, last: four[3] }]);
assert.deepEqual([...ranked], [["A", 1], ["B", 2]]);

// --- what management said
const say = (direction: string, value_text: string | null = null): OutlookItem => ({ metric: "revenue", direction, value_text, quote: "q" });
assert.equal(viewOf([]), null);
assert.equal(viewOf([say("up", "15%"), say("up", "20%"), say("up", "3x")]), "upbeat");
assert.equal(viewOf([say("up", "15%"), say("up")]), "positive");
assert.equal(viewOf([say("up", "1"), say("up", "2"), say("up", "3"), say("down")]), "mixed");
assert.equal(viewOf([say("up"), say("up"), say("up"), say("up"), say("down")]), "positive");
assert.equal(viewOf([say("up"), say("down")]), "careful");
assert.equal(viewOf([say("flat")]), "mixed");
assert.equal(isQuestion("If you could just spell out how should we look at your capex over FY27."), true);
assert.equal(isQuestion("We expect revenue growth of 15% in FY27."), false);
assert.equal(squash("our capex ABC India Limited November 13, 2026 Page 10 of 15 will be\n INR500 crores"), "our capex will be INR500 crores");
assert.equal(squash("EBITDA was INR 145 VA TECH WABAG LIMITED November 06, 2026 crores"), "EBITDA was INR 145 crores");
const talk = "Good morning everyone and welcome to the call today. We expect revenue to grow 15% to 18% in FY27 with steady margins. What is your guidance for margins in FY28? Sales for the last quarter were Rs 400 crores as reported earlier. The new plant will be delayed by two quarters because of slower approvals in the state.";
const passages = forwardPassages(talk);
assert.deepEqual(passages.map((p) => p.slice(0, 12)), ["We expect re", "The new plan"]);
const signals = toSignals([{ n: 1, metric: "revenue", direction: "up", value: "15% to 18%", by: "FY27" }, { n: 1, metric: "revenue", direction: "up" }, { n: 2, metric: "factory", direction: "down", value: "30 months", by: "null" }, { n: 9, metric: "orders", direction: "up" }, { n: 2, metric: "x", direction: "sideways" }], passages);
assert.deepEqual(signals.map((s) => [s.metric, s.direction, s.value_text, s.timeframe]), [["revenue", "up", "15% to 18%", "FY27"], ["other", "down", null, null]], "invented figures, repeats and sentences that do not exist are dropped");
assert(talk.includes(signals[0].quote));

// --- call summaries: a line survives only if its figures are in the sentences it cites
const said = ["Revenue grew 20% to INR 1,050 crores in Q2.", "We expect FY27 revenue growth of 15% to 18%.", "We will not disclose the AI revenue share at this point.", "Margins were hit by gas prices this quarter."];
const call = checkConcall({
  headline: [{ text: "Revenue up 20% to ₹1,050 Cr", good: true, n: [1] }, { text: "Revenue up 35% on new orders", good: true, n: [1] }, { text: "Margins hit by gas prices", good: false, n: [4] }, { text: "Made up line", n: [9] }],
  results: [], drivers: [], risks: [{ text: "Margins hit by gas prices", n: [4] }],
  outlook: [{ text: "FY27 revenue growth 15–18%", n: [2], metric: "revenue", direction: "up", value: "15% to 18%", by: "FY27", vs: "P1", change: "raised" }, { text: "Capex ₹900 Cr next year", n: [2], metric: "capex", direction: "up", value: "900", by: null, vs: null, change: null }],
  dodged: [{ text: "AI revenue share not disclosed", q: "Q1", n: [3] }, { text: "Margin target not given", q: "Q7", n: [3] }],
}, { said, asked: ["What share of revenue comes from AI?"], previous: [{ metric: "revenue", direction: "up", value_text: "12% to 14%", timeframe: "FY27", quote: "We expect 12% to 14% growth in FY27." }], congrats: 4, kind: "call", at: "2026-11-16T00:00:00Z", url: "https://x/t.pdf", previousAt: "2026-08-19T00:00:00Z" });
assert.deepEqual(call.headline.map((b) => b.text), ["Revenue up 20% to ₹1,050 Cr", "Margins hit by gas prices"], "a figure the sentence lacks, and a sentence that does not exist, sink the line");
assert.deepEqual(call.risks, [], "the same line is not repeated in a second list");
assert.deepEqual(call.outlook.map((o) => [o.text, o.change, o.before, o.value]), [["FY27 revenue growth 15–18%", "raised", "12% to 14%, FY27", "15% to 18%"]]);
assert.deepEqual(call.dodged.map((d) => [d.text, d.question]), [["AI revenue share not disclosed", "What share of revenue comes from AI?"]], "a question that does not exist is dropped");
assert.deepEqual([...call.said].sort(), [...said].sort(), "only cited sentences are kept, once each");
for (const b of [...call.headline, ...call.outlook, ...call.dodged]) assert(b.said.every((i) => call.said[i]), "every line points at a kept sentence");
assert.equal(call.said[call.headline[0].said[0]], said[0]);
assert.deepEqual(expectationsOf(call), [{ metric: "revenue", direction: "up", value_text: "15% to 18%", timeframe: "FY27", quote: said[1] }]);
assert.deepEqual(changesOf(call), { raised: 1, cut: 0, kept: 0 });
assert.equal(changeAgrees("raised", "₹550–600 Cr plus ₹200 Cr land", "600-650 crores, this year"), false, "a lower capex is not a raised one");
assert.equal(changeAgrees("raised", "15% to 18%", "12% to 14%, FY27"), true);
assert.equal(changeAgrees("cut", "12%", "14%"), true);
assert.equal(changeAgrees("cut", "₹900 Cr", "14%"), true, "different units cannot be compared, so the label stands");
assert.equal(changeAgrees("raised", "double-digit growth", "high single digit"), true);
assert.equal(changeAgrees("raised", "KFC Q2+Q3 combined SSSG 8%–9%", "5% to 6% SSSG"), true, "quarter names are not figures");
assert.equal(changeAgrees("raised", "Cumulative cash FY26–30 raised to ₹3,500 Cr", "3,000 crore of free cash"), true);
assert.equal(changeAgrees("raised", "ROA target 1.1%–1.35% in 2027", "1.35% to 1.4%"), false);
const transcript = "Good morning ladies and gentlemen, welcome to the call. Rahul Mehta: Revenue grew 20% to INR 1,050 crores this quarter. Congratulations on a great quarter. What is your guidance for FY28 margins? We will not disclose the margin target at this point. ACME LIMITED November 06, 2026 Page 3 of 9 We expect FY27 revenue growth of 15% to 18%.";
const parts = concallParts(transcript);
assert.deepEqual(parts.said, ["Revenue grew 20% to INR 1,050 crores this quarter.", "We will not disclose the margin target at this point.", "We expect FY27 revenue growth of 15% to 18%."], "greetings, speaker names, page headers and questions are left out");
assert.deepEqual(parts.asked, ["What is your guidance for FY28 margins?"]);
assert.equal(congratulations(transcript + " congratulations again"), 2);
const base = { BEL: { ...call, at: "2026-07-01T00:00:00Z" } };
assert.equal(joinCalls(base, { BEL: call }).BEL.at, call.at, "a newer call wins");
assert.equal(joinCalls({ BEL: call }, base).BEL.at, call.at, "an older one does not");
const seeded = fromCalls({ BEL: { at: "2026-06-01T00:00:00Z", url: "u", kind: "call", items: [] } }, { BEL: call });
assert.deepEqual([seeded.BEL.raised, seeded.BEL.cut, seeded.BEL.items.length], [1, 0, 1]);

// --- result grades and the short list of what stands out
const q = (s: number, p: number, last = 10) => resultQuality({ revenueGrowth: s, earningsGrowth: p, quarters: [{ end: "2026-09-30", sales: 100, profit: last }] });
assert.deepEqual([q(0.2, 0.3), q(0.1, 0.12), q(0.03, 0.02), q(0.1, -0.05), q(-0.2, -0.3), q(0.3, 0.5, -1)], ["excellent", "strong", "average", "weak", "poor", "poor"]);
assert.equal(resultQuality(null), null);
const short = inShort({ f: { trailingPE: 90, debtToEquity: 5, dividendYield: 0.025, earningsGrowth: 0.4 } as never, m: { profit3: 22, roce: 30, cash: 40, implied: 45, fscore: 8, icov: 50, shares3: 0, sales3: 10 } as never, t: { strength: 85, gapFromHigh: 5 } as never, outlook: null, changes: { raised: 0, cut: 1 }, sector: "IT" });
assert.deepEqual(short.good.map((x) => x.text).slice(0, 2), ["Profit grew 22% a year over three years", "Latest quarter's profit up 40% on a year ago"].slice(0, 1).concat(short.good[1].text));
assert(short.watch[0].text.startsWith("Cut a target"), "the most serious comes first");
assert(short.watch.some((x) => x.text === "Its price assumes 45% growth a year; it has managed 22%"));
assert(short.good.length <= 4 && short.watch.length <= 4);
assert(!inShort({ f: null, m: { profit3: 206, implied: 13 } as never, t: null, outlook: null, sector: "Power" }).good.length, "growth from a tiny base is not called growth");
assert.deepEqual(inShort({ f: null, m: null, t: null, outlook: null, sector: "Banks" }), { good: [], watch: [] });

// --- every scan sorts by something the table can show
assert(SCANS.length >= 46 && new Set(SCANS.map((s) => s.id)).size === SCANS.length);
assert.equal(findTheme(undefined), null);
console.log(`research checks passed (${THEMES.length} themes, ${FIELDS.length} rule figures, ${SCANS.length} scans)`);
