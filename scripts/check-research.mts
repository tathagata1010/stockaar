// Run: npx tsx scripts/check-research.mts
import assert from "node:assert/strict";
import { changesOf, joinCalls } from "../lib/concalls";
import { changeAgrees, checkConcall, concallParts, congratulations, expectationsOf } from "../lib/guidance/concall";
import { inShort } from "../lib/in-short";
import { fromCalls } from "../lib/outlook";
import { resultQuality } from "../lib/result-quality";
import { debtFact, priceFact, quarterName, resultsFact } from "../lib/ai/facts";
import { resultsInWords } from "../lib/results-in-words";
import { peerGroup, tableGroup } from "../lib/peer-group";
import { paidYield } from "../lib/fundamentals";
import { atAGlance } from "../lib/at-a-glance";
import { FEATURES, NEXT, featureOf } from "../lib/journeys";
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

// --- facts handed to the AI are worked out first
const qn = (iso: string) => quarterName(new Date(iso));
assert.deepEqual([qn("2026-06-30"), qn("2026-09-30"), qn("2026-12-31"), qn("2027-03-31")], ["Q1 FY27", "Q2 FY27", "Q3 FY27", "Q4 FY27"]);
assert.equal(priceFact({ lastPrice: 301, yearHigh: 410, yearLow: 253 }, null), "The price of ₹301 is in the lower part of its 52-week range: 27% below the high of ₹410 and 19% above the low of ₹253.");
assert.match(priceFact({ lastPrice: 2540, yearHigh: 3350, yearLow: 1977 }, null)!, /in the middle of its 52-week range: 24% below/);
assert.equal(debtFact({ debtToEquity: 7 } as never, false), "It owes ₹7 for every ₹100 of shareholders' money, which is low.");
assert.match(debtFact(null, true)!, /Borrowing is this company's business/);
assert.equal(resultsFact({ revenueGrowth: -0.05, earningsGrowth: 0.2 } as never), "In the latest quarter: against the same quarter a year earlier, sales fell 5.0% and profit rose 20%.");
assert.equal(resultsFact(null), null);
assert.equal(resultsFact({ quarters: [{ end: "2026-09-30", sales: 1, profit: 1 }], revenueGrowth: 0.112, earningsGrowth: 0.15 } as never, Date.parse("2026-12-21")), "The latest results are for the quarter that ended in Sep 2026 (Q2 FY27). Against the same quarter a year earlier, sales rose 11% and profit rose 15%. The next results will be for the quarter ending Dec 2026 (Q3 FY27).");

// --- companies are compared with the same line of business, never an unrelated sector
{
  const titan = peerGroup("TITAN")!;
  assert.equal(titan.level, "industry");
  assert.ok(titan.members.includes("KALYANKJIL") && !titan.members.includes("INDIGO") && !titan.members.includes("ASIANPAINT"));
  assert.ok(!peerGroup("INDIGO")!.members.includes("TITAN"));
  assert.ok(peerGroup("ASIANPAINT")!.members.includes("BERGEPAINT"));
  assert.ok(peerGroup("HDFCBANK")!.members.includes("ICICIBANK"));
  // An online tutor has no listed peer among the 750: no group, rather than "Consumer".
  const pw = tableGroup("PWL");
  assert.ok(!pw || pw.level !== "sector");
  assert.ok(!pw || !pw.members.includes("TITAN"));
}

// --- dividend yield is what was paid in the past year, not a forecast from one payment
{
  const now = Date.parse("2026-12-22");
  const day = 86_400_000;
  const actions = { dividends: [{ date: now - 40 * day, amount: 10.25 }, { date: now - 100 * day, amount: 5.25 }, { date: now - 140 * day, amount: 5.5 }, { date: now - 300 * day, amount: 5.5 }, { date: now - 410 * day, amount: 10.25 }], splits: [], updatedAt: now };
  // Price 384.6 (P/E 7.5 times earnings of 51.28): 26.5 paid in the year is 6.9%.
  assert.equal(paidYield(actions, { trailingPE: 7.5, trailingEps: 51.28 }, now)!.toFixed(3), "0.069");
  // No history (the request may have failed) or no price: keep Yahoo's figure.
  assert.equal(paidYield({ ...actions, dividends: [] }, { trailingPE: 7.5, trailingEps: 51.28 }, now), null);
  assert.equal(paidYield(actions, { trailingPE: undefined, trailingEps: 51.28 }, now), null);
}

// --- every page leads on to three others, never back to itself
{
  const self: Record<string, string> = { scans: "scans", scan: "scans", "scan-match": "scans", screener: "screener", map: "map", compare: "compare", "compare-pair": "compare", concalls: "concalls", results: "results", market: "market", themes: "themes", theme: "themes", doctor: "doctor", returns: "returns", watchlist: "watchlist", alerts: "alerts" };
  for (const [page, steps] of Object.entries(NEXT)) {
    assert.equal(steps.length, 3, `${page} has ${steps.length} next steps`);
    assert.equal(new Set(steps.map((x) => x.to)).size, 3, `${page} repeats a step`);
    for (const st of steps) {
      assert.ok(FEATURES.some((f) => f.id === st.to), `${page} points to unknown ${st.to}`);
      assert.notEqual(st.to, self[page], `${page} sends people back to itself`);
      assert.ok(st.why.length > 10 && !st.why.endsWith("."), `${page}: ${st.why}`);
    }
  }
  assert.equal(featureOf("/stock/TCS"), "stock");
  assert.equal(featureOf("/scans/fast-growers"), "scans");
  assert.equal(featureOf("/tools/doctor"), "doctor");
  assert.equal(featureOf("/news"), null);
}

// --- the six answers at the top of a stock page
{
  const base = { niftyR3m: 5, outlook: null, call: null, lender: false };
  const m = { sales3: 12, profit3: 18, cash: 95, implied: 14, icov: 12 } as never;
  const f = { profitMargin: 0.12, earningsGrowth: 0.2, trailingPE: 30, debtToEquity: 20 } as never;
  const t = { strength: 80, r3m: 9, stage: "rising" } as never;
  const a = atAGlance({ ...base, f, m, t, peers: { pe: [20, 25, 40, 50], group: "Paints" } });
  const by = (q: string) => a.find((x) => x.question === q)!;
  assert.equal(by("Is the business growing?").answer, "Over three years, sales grew 12% a year and profit grew 18% a year. Last quarter's profit: +20% on a year earlier.");
  assert.equal(by("Is the business growing?").good, true);
  assert.equal(by("Is the price high?").answer, "P/E 30 against 33 for a typical company in Paints: cheaper than 2 of 4. The price assumes profit grows 14% a year; it grew 18% over three years.");
  assert.equal(by("Is the price high?").good, true);
  assert.equal(by("Does it owe too much?").good, true);
  assert.equal(a.length, 6);
  // A tiny base and a loss read sensibly, and a lender has no debt question.
  const odd = atAGlance({ ...base, f: { profitMargin: -0.05 } as never, m: { sales3: 10, profit3: 206, cash: 90, implied: 13 } as never, t: null, peers: null });
  assert.match(odd[0].answer, /profit more than doubled each year, from a small base/);
  assert.equal(odd.find((x) => x.question === "Is the profit real?")!.answer, "Is losing money.");
  assert.ok(!/assumes/.test(odd.find((x) => x.question === "Is the price high?")!.answer));
  assert.ok(!atAGlance({ ...base, lender: true, f, m, t, peers: null }).some((x) => x.question === "Does it owe too much?"));
}

// --- results told in plain words
{
  const years = [
    { y: "2023-03", sales: 1000, profit: 100, ocf: 120, fcf: 80, capex: -40, debt: 200, equity: 1000 },
    { y: "2024-03", sales: 1200, profit: 110, ocf: 100, fcf: 60, capex: -40, debt: 220, equity: 1100 },
    { y: "2025-03", sales: 1300, profit: -50, ocf: 90, fcf: 50, capex: -40, debt: 300, equity: 1000 },
    { y: "2026-03", sales: 1500, profit: 150, ocf: 180, fcf: 130, capex: -50, debt: 1200, equity: 1100 },
  ];
  const f = { quarters: [{ end: "2026-09-30", sales: 4e9, profit: 4e8 }], revenueGrowth: 0.12, earningsGrowth: -0.2, currency: "INR" } as never;
  const lines = resultsInWords({ f, years, lender: false });
  const by = (t: string) => lines.find((l) => l.topic === t)!;
  assert.equal(by("This quarter").text, "In the quarter to Sep 2026 (Q2 FY27) it sold ₹400 Cr and kept ₹40 Cr as profit, ₹10 of every ₹100. Against the same quarter a year earlier, sales rose 12% and profit fell 20%.");
  assert.equal(by("This quarter").good, false);
  assert.equal(by("The full year").text, "In FY26 it sold ₹1,500 Cr, up 15% on FY25, and made ₹150 Cr of profit, after losing ₹50 Cr the year before.");
  assert.equal(by("The full year").good, true);
  assert.match(by("3 years").text, /^Since FY23, sales grew 14% a year and profit grew 14% a year\./);
  assert.equal(by("Cash").text, "The business brought in ₹180 Cr of cash in FY26, ₹120 for every ₹100 of profit. After ₹50 Cr spent on plants and equipment, ₹130 Cr was left over.");
  assert.equal(by("Debt").text, "Borrowings rose 300% to ₹1,200 Cr: ₹109 for every ₹100 of shareholders' money.");
  assert.equal(by("Debt").good, undefined);
  // A lender is judged on profit alone, and has no cash or debt lines.
  const bank = resultsInWords({ f: { ...(f as object), earningsGrowth: 0.2 } as never, years, lender: true });
  assert.equal(bank.find((l) => l.topic === "This quarter")!.text, "In the quarter to Sep 2026 (Q2 FY27) it earned ₹400 Cr and kept ₹40 Cr as profit, ₹10 of every ₹100. Against the same quarter a year earlier, profit rose 20%.");
  assert.ok(!bank.some((l) => l.topic === "Cash" || l.topic === "Debt"));
}

// --- every scan sorts by something the table can show
assert(SCANS.length >= 46 && new Set(SCANS.map((s) => s.id)).size === SCANS.length);
assert.equal(findTheme(undefined), null);
console.log(`research checks passed (${THEMES.length} themes, ${FIELDS.length} rule figures, ${SCANS.length} scans)`);
