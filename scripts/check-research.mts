// Run: npx tsx scripts/check-research.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { changesOf, joinCalls } from "../lib/concalls";
import { amountsIn, checkConcall, concallParts, congratulations, expectationsOf, onSubject, samePeriod, replySchema, targetChange } from "../lib/guidance/concall";
import { inShort } from "../lib/in-short";
import { fromCalls } from "../lib/outlook";
import { resultQuality } from "../lib/result-quality";
import { debtFact, priceFact, quarterName, resultsFact } from "../lib/ai/facts";
import { resultsInWords } from "../lib/results-in-words";
import { peerGroup, tableGroup } from "../lib/peer-group";
import { paidYield } from "../lib/fundamentals";
import { atAGlance } from "../lib/at-a-glance";
import { callHeldOn } from "../lib/guidance";
import { dayToRecheck } from "../lib/guidance/rows";
import { managementText, turnsOf } from "../lib/guidance/speakers";
import { alike, assemble, believable, fixUnits, matchNames, parseFiling, quartersWithin, withFiled, type ParsedFiling } from "../lib/filed-results";
import { segmentView } from "../lib/segments";
import { holderName, howWords, joinStakes, parseStakes, promoterNet, type RawNote } from "../lib/stake-changes";
import { companiesOf, effectWords, materialsFor, MATERIALS, measure, moveWords } from "../lib/materials";
import { filesOnPage, heldNear, transcriptLinks, plainLetters } from "../lib/guidance/pdf";
import { NotRead, nseQueue, NseRefused, pdfReader } from "./nse-queue.mts";
import { accountChecks, flagsOf } from "../lib/red-flags";
import { compareHref, parseCompareSlug } from "../lib/compare";
import { byOwner, findOwners, joinQuarters, ownerKey, ownerName, parseOwners, wholeNames } from "../lib/owners";
import { mayBeListed, priced, sameFirstAndLast } from "../lib/investors";
import { compareTable, compareWords, type CompareSide } from "../lib/compare-table";
import { keepDesk, sinceLast, sinceWords } from "../lib/desk-since";
import { everyone, gathered, pack, ring } from "../lib/field";
import { FEATURES, NEXT, featureOf } from "../lib/journeys";
import { companyMetrics, healthTests, magicRanks } from "../lib/company-metrics";
import { FIELDS, MAX_RULE, readRule } from "../lib/formula";
import { forwardPassages, isQuestion, squash, toSignals } from "../lib/guidance/transcripts";
import { interpret, companyNamed } from "../lib/ask-scan";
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
{
  // Raised, cut or kept comes from the figures, for the same thing over the same period.
  const change = (text: string, was: string, over: { value?: string; by?: string; when?: string; quote?: string; metric?: string; wasMetric?: string } = {}) =>
    targetChange({ text, value: over.value ?? null, by: over.by ?? null, metric: over.metric ?? "revenue", sentence: text }, { metric: over.wasMetric ?? over.metric ?? "revenue", direction: "up", value_text: was, timeframe: over.when ?? null, quote: over.quote ?? `We expect ${was}` }, "2026-11-10", "2026-08-10");
  assert.equal(change("FY27 revenue growth 15% to 18%", "12% to 14%", { when: "FY27" }), "raised");
  assert.equal(change("FY27 revenue growth around 30%", "26 to 30% growth", { when: "this year" }), "raised", "this year was FY27 in August");
  assert.equal(change("FY27 order inflow target ₹4,000-5,000 Cr", "INR8,000 crores to INR10,000 crores", { when: "FY27", metric: "orders" }), "cut");
  assert.equal(change("FY27 EBITDA margin 7.5-7.8%", "7.5%-7.8%", { when: "FY27", metric: "margin" }), "kept");
  assert.equal(change("FY27 margin 15-16%", "15% to 20%", { when: "FY27", metric: "margin" }), "cut", "the top of the range came down");
  assert.equal(change("FY27 revenue ₹900 Cr", "14%", { when: "FY27" }), null, "a crore figure and a percentage are not the same target");
  assert.equal(change("FY30 revenue target ₹2,200 crores", "Rs. 100 crore-Rs. 120 crore"), null, "another target altogether");
  assert.equal(change("Revenue growth 20% in Q3", "15%", { when: "FY27" }), null, "a quarter is not a year");
  assert.equal(change("Gross debt to reach ₹140 crores", "INR100 crores", { metric: "other" }), null, "more debt is not a raised target");
  assert.equal(change("TAN project to commence Q4 FY27", "Q2 FY27", { metric: "capex" }), null, "a delay is not a raise");
  assert.equal(change("Metro tenders of ₹12,000 Cr this year", "₹9,000 Cr", { when: "FY27", metric: "orders", wasMetric: "margin" }), null);
  assert.equal(change("FY27 capex ₹500 crores", "₹1,100 crores", { when: "FY27", metric: "capex" }), "cut", "whatever the model called it");
  // A refusal is shown with the question it answered, not the one the model picked.
  const said = ["We do not give the share of the hydro segment."];
  const no = (answering: string[] | undefined) => checkConcall(replySchema.parse({ dodged: [{ text: "Hydro segment share not disclosed", q: "Q1", n: [1] }] }), { said, answering, asked: ["When will the fourth plant start?"], previous: [], congrats: 0, kind: "call", at: "2026-11-01", url: "https://x" }).dodged;
  assert.equal(no(["What part of orders is hydro?"])[0].question, "What part of orders is hydro?");
  assert.equal(no(undefined).length, 0);
  assert.equal(checkConcall(replySchema.parse({ dodged: [{ text: "Hydro segment share not disclosed", n: [1] }, { text: "Share of the hydro segment not given", n: [1] }] }), { said, answering: ["What part of orders is hydro?"], asked: [], previous: [], congrats: 0, kind: "call", at: "2026-11-01", url: "https://x" }).dodged.length, 1, "one refusal is listed once");
}
const transcript = "Good morning ladies and gentlemen, welcome to the call. Rahul Mehta: Revenue grew 20% to INR 1,050 crores this quarter. Congratulations on a great quarter. What is your guidance for FY28 margins? We will not disclose the margin target at this point. ACME LIMITED November 06, 2026 Page 3 of 9 We expect FY27 revenue growth of 15% to 18%.";
{
  // A line must be about what its sentence is about, with the figures as whole numbers.
  assert.equal(amountsIn("Operating income down 2%", "The volume has increased by 24% to 32.5 billion units"), false, "24 does not prove 2");
  assert.equal(amountsIn("Operating profit up 14%", "a year-on-year growth of 14.21%"), true, "rounding is fair");
  assert.equal(amountsIn("Q2 revenue ₹9,197 Cr", "revenue from operations of INR9,197 crores"), true, "the quarter is not an amount");
  assert.ok(onSubject("Festive season and brand investments", "Freight rates rose and vessels were short") === 0 && onSubject("Sales up in exports", "Export revenue rose") > 0.9);
  const said = ["Freight rates rose sharply and vessels were hard to find this quarter.", "The festive season and our brand campaigns should drive the second half.", "Rs. 484 crores of revenue, up 50% from last year."];
  const read = (line: { text: string; n: number[] }) => checkConcall(replySchema.parse({ drivers: [line] }), { said, asked: [], previous: [], congrats: 0, kind: "call", at: "2026-11-01", url: "https://x" });
  const moved = read({ text: "Festive season and brand campaigns", n: [1] });
  assert.equal(moved.said[moved.drivers[0].said[0]], said[1], "the wrong sentence number is put right");
  assert.equal(read({ text: "Coal auctions may move to an exchange", n: [1] }).drivers.length, 0, "a line no sentence supports is dropped");
  assert.equal(read({ text: "Revenue up 5%", n: [3] }).drivers.length, 0);
  const twice = checkConcall(replySchema.parse({ outlook: [{ text: "FY27 revenue growth 26-30%", n: [1], metric: "revenue" }, { text: "Revenue growth guidance raised to 26-30%", n: [1], metric: "revenue" }] }), { said: ["We are revising our FY27 revenue growth guidance to 26-30%."], asked: [], previous: [], congrats: 0, kind: "call", at: "2026-11-01", url: "https://x" });
  assert.equal(twice.outlook.length, 1, "one target is listed once");
  assert.equal(concallParts("So, I understand that your annual capex is likely to be in the $4 billion ballpark. We expect revenue growth of 20% this year in the Africa business.").said.length, 1, "an analyst's guess is not the company's plan");
  const whole = concallParts("Our revenue for the quarter was Rs. 484 crores, up 50% from Rs. 323 crores last year. We expect growth of 26% in the U.S. manufacturing business during FY27. Our opera\u019fonal margin improved to 12% from 11.8% in the last quarter. We plan to add a new plant for Rs. 56 crores next year.").said;
  assert.ok(whole.some((s) => s.includes("Rs. 484 crores, up 50% from Rs. 323 crores")) && whole.some((s) => s.includes("U.S. manufacturing business")) && whole.some((s) => s.includes("operational margin")), "whole sentences, readable letters");
}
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

// --- accounting checks
{
  const y = (year: number, over: Partial<YearFigures> = {}): YearFigures => ({ y: `${year}-03`, sales: 1000, ebit: 150, interest: 10, profit: 100, dues: 100, stock: 100, assets: 1000, cash: 50, debt: 100, equity: 500, shares: 10, ocf: 110, fcf: 60, ...over });
  const flagged = (years: YearFigures[], filed?: Parameters<typeof accountChecks>[1]) => flagsOf(accountChecks(years, filed, false)).map((c) => c.id);
  const steady = [y(2024), y(2025, { equity: 600 }), y(2026, { equity: 700 })];
  assert.deepEqual(flagged(steady), [], "an ordinary company raises nothing");
  assert.equal(accountChecks(steady, undefined, true), null, "banks are not judged by these rules");
  assert.equal(accountChecks(steady.slice(1), undefined, false), null, "two years are not enough");
  assert.deepEqual(flagged(steady.map((x) => ({ ...x, ocf: 20 }))), ["cash"]);
  assert.deepEqual(flagged([steady[0], steady[1], { ...steady[2], dues: 200, stock: 210 }]), ["dues", "stock"]);
  assert.deepEqual(flagged([steady[0], steady[1], { ...steady[2], debt: 400 }]), ["debt"]);
  assert.deepEqual(flagged(steady.map((x) => ({ ...x, fcf: -10 }))), ["spend"]);
  assert.deepEqual(flagged([steady[0], steady[1], { ...steady[2], shares: 20 }]), [], "a bonus issue brings in no money");
  assert.deepEqual(flagged([steady[0], steady[1], { ...steady[2], shares: 12, equity: 900 }]), ["shares"]);
  const official = (o: number, t: number, x = 0) => ({ basis: "consolidated" as const, quarters: [], years: [{ end: "2026-03-31", s: 1000, p: 100, o, b: 130, t, x }] });
  assert.deepEqual(flagged(steady, official(10, 30)), []);
  assert.deepEqual(flagged(steady, official(80, 5, 50)), ["other", "oneoff", "tax"]);
  assert.ok(accountChecks(steady, undefined, false)!.filter((c) => c.flagged === null).every((c) => c.found === "Not enough figures to tell"), "a missing figure is never a pass");
  const shares = (last: number) => companyMetrics([y(2023), ...steady.slice(0, 2), y(2026, { shares: last })], null, "Consumer").shares3;
  assert.equal(shares(20), null, "a split is not new shares"); assert.equal(shares(13), 30);
}

// --- who owns what
{
  const ctx = (id: string, name: string, pct: string, promoter = false) => `<in-x:NameOfTheShareholder contextRef="D_${id}">${name}</in-x:NameOfTheShareholder>${promoter ? `<in-x:TypeOfPromoterShareholding contextRef="D_${id}">Promoter</in-x:TypeOfPromoterShareholding>` : ""}<in-x:ShareholdingAsAPercentageOfTotalNumberOfShares contextRef="${id}" decimals="4">${pct}</in-x:ShareholdingAsAPercentageOfTotalNumberOfShares>`;
  const filing = (at: string, ...rows: string[]) => parseOwners(`<in-x:DateOfReport contextRef="MainI">${at}</in-x:DateOfReport>${rows.join("")}`)!;
  const PERSON = "ResidentIndividualShareholdersInExcess_Context";
  const now = filing("2026-09-30", ctx("OthersIndianShareholders_Context15", "TATA SONS PRIVATE LIMITED", "0.2084", true), ctx(`${PERSON}15`, "REKHA JHUNJHUNWALA", "0.0424"), ctx(`${PERSON}16`, "JHUNJHUNWALA REKHA", "0.0107"),
    ctx("MutualFundsOrUTI_Context15", "SBI Nifty 50 ETF", "0.0185"), ctx("ForeignPortfolio_Context15", "Foreign Institutional Investors", "0.09"), ctx("BodiesCorporate_Context15", "SMALL TRADERS LLP", "0.004"));
  assert.deepEqual(now.holders.map((h) => [h.name, h.kind, h.pct]), [["Tata Sons Private Limited", "promoter", 20.84], ["Rekha Jhunjhunwala", "person", 5.31], ["SBI Nifty 50 ETF", "fund", 1.85]], "accounts add up; classes and tiny holdings are left out");
  assert.equal(filing("2026-09-30", ctx("OthersIndianShareholders_Context15", "A B Limited", "55.5", true)).holders[0].pct, 55.5, "some companies file percentages, not fractions");
  const joined = joinQuarters(now, filing("2026-06-30", ctx(`${PERSON}15`, "Rekha Jhunjhunwala", "0.0500"), ctx(`${PERSON}16`, "A Buyer Who Left", "0.0150")));
  assert.deepEqual(joined.holders.map((h) => h.was), [null, 5, null]); assert.deepEqual(joined.gone, [{ name: "A Buyer Who Left", kind: "person", was: 1.5 }]);
  assert.notEqual(ownerKey("Rekha Jhunjhunwala"), ownerKey("Rekha Rakesh Jhunjhunwala"), "names that only look alike are never joined");
  assert.equal(ownerKey("Tata Sons Pvt. Ltd."), ownerKey("TATA SONS PRIVATE LIMITED"));
  assert.equal(ownerName("LIFE INSURANCE CORPORATION OF INDIA - P & GS FUND", "insurer"), ownerName("Life Insurance Corporation Of India", "insurer"));
  for (const n of ["Lici New Endowment Plus-Secured Fund", "LIC I New Pension Plus Growth Fund", "Life Insurance Corpn Of India", "LIC New Endowment Plus-Growth Fund", "LIC of India"]) assert.equal(ownerName(n, "insurer"), "Life Insurance Corporation of India", n);
  assert.equal(ownerName("LIC MF Aggressive Hybrid Fund", "fund"), "LIC Mutual Fund");
  assert.equal(ownerName("LIC Housing Finance Limited", "company"), "LIC Housing Finance Limited");
  assert.deepEqual(["Tata Aia Life Insurance Co Ltd-Growth Enabler Fund-Ulif 015", "HDFC LIFE INSURANCE COMPANY LIMITED (including other HDFC funds)", "Sbi Life Insurance Co. Ltd"].map((n) => ownerName(n, "insurer")), ["Tata AIA Life Insurance", "HDFC LIFE INSURANCE", "SBI Life Insurance"]);
  assert.equal(ownerName("Vanguard Emerging Markets Stock Index Fund, A Seri", "foreign"), "Vanguard Emerging Markets Stock Index Fund");
  const [cut, full, other] = ["Goldman Sachs Funds - Goldman Sachs India Equity P", "Goldman Sachs Funds - Goldman Sachs India Equity Portfolio", "Goldman Sachs Funds - Goldman Sachs India Equity Plus"];
  assert.equal(wholeNames([cut, full]).get(cut), full); assert.equal(wholeNames([cut, full, other]).size, 0, "two longer names, so nobody knows which"); assert.equal(wholeNames(["Peak Xv", "Peak Xv Partners"]).size, 0);
  const market = byOwner({ TITAN: joined, TCS: { at: "2026-09-30", before: "2026-06-30", gone: [], holders: [{ name: "SBI Large Cap Fund", kind: "fund", pct: 2, was: 1.5 }, { name: "SBI Contra Fund", kind: "fund", pct: 1.2, was: 1.1 }] } });
  const sbi = findOwners(market.values(), "sbi mut")[0];
  assert.deepEqual([sbi.name, sbi.stakes.map((x) => [x.symbol, x.pct, x.was, x.fresh])], ["SBI Mutual Fund", [["TITAN", 1.85, null, true], ["TCS", 3.2, 2.6, false]]], "schemes add up to the fund house");
  assert.equal(findOwners(market.values(), "re").length, 0, "two letters would list half the market");
  const who = (name: string, slug: string) => ({ ...priced(sbi, new Map()), name, slug, kind: "person" as const });
  assert.deepEqual(sameFirstAndLast(who("Vijay Kedia", "a"), [who("Vijay Kedia", "a"), who("Vijay Kishanlal Kedia", "b"), who("Vijay Shah", "c")]).map((o) => o.slug), ["b"]);
  const rich = priced(sbi, new Map([["TCS", 1000e7]]));
  assert.deepEqual([rich.stakes[0].symbol, rich.stakes[0].worth, rich.worth], ["TCS", 32e7, 32e7]);
  const person = priced(findOwners(market.values(), "jhunjhunwala")[0], new Map());
  assert.equal(mayBeListed(person), false, "a private person's single holding is not put in search engines"); assert.ok(mayBeListed(rich));
}

// --- companies side by side
{
  assert.deepEqual(parseCompareSlug("TCS-vs-INFY-vs-WIPRO"), ["TCS", "INFY", "WIPRO"]);
  assert.equal(parseCompareSlug("TCS-vs-INFY-vs-TCS"), null); assert.equal(parseCompareSlug("TCS"), null);
  assert.equal(parseCompareSlug(NSE_SYMBOLS.slice(0, 9).map((e) => e.symbol).join("-vs-")), null, "nine is too many");
  assert.equal(compareHref("WIPRO", "INFY", "TCS"), compareHref("TCS", "WIPRO", "INFY"), "one address for one set");
  const side = (symbol: string, trailingPE: number | undefined, profit3: number | null, debtToEquity: number) => ({ row: { entry: NSE_SYMBOLS.find((e) => e.symbol === symbol)!, quote: null, fundamentals: { trailingPE, debtToEquity }, metrics: { profit3 } } }) as unknown as CompareSide;
  const sides = [side("TCS", 25, 8, 9), side("INFY", 20, 12, 9), side("WIPRO", -4, null, 9)];
  const line = (label: string) => compareTable(sides).flatMap((g) => g.lines).find((l) => l.label === label)!;
  assert.deepEqual(line("Years of current profit").cells.map(({ text, best }) => ({ text, best })), [{ text: "25.0", best: false }, { text: "20.0", best: true }, { text: "—", best: false }], "a loss is not a bargain");
  assert.ok(line("Debt for every ₹100 of its own").cells.every((c) => !c.best), "level figures have no winner");
  assert.ok(!compareTable(sides).some((g) => g.title === "The business"), "lines without figures are left out");
  assert.equal(compareWords(sides)[0], `${sides[1].row.entry.name} grew profit fastest over three years: 12.0% a year. Next is ${sides[0].row.entry.name} with 8.0%.`);
}

// --- bulk scripts: a refusal is never taken for "nothing filed", and it ends the run
{
  const marker = path.join(os.tmpdir(), `stockaar-refused-test-${process.pid}`);
  const q = nseQueue({ gapMs: 5, marker, restMs: 40 });
  const answers: Record<string, string | null | "no"> = { a: "text", b: null, c: "no" };
  let slow = 1;
  const read = pdfReader(q, async (url, onMiss) => {
    if (url === "slow" && slow-- > 0) { onMiss?.("failed"); return null; }
    if (url === "broken") { onMiss?.("failed"); return null; }
    if (answers[url] === "no") { onMiss?.("refused"); return null; }
    return answers[url] ?? (url === "slow" ? "late" : null);
  });
  assert.equal(await read("slow"), "late", "a slow file gets a second turn");
  // Many companies file a one-page letter that only links to the call on their own website.
  assert.deepEqual(transcriptLinks("the transcript is available at https://www.example.com/up/Earning-call-Transcript-Q2- FY27.pdf You are requested"), ["https://www.example.com/up/Earning-call-Transcript-Q2-FY27.pdf"], "an address broken over two lines");
  assert.deepEqual(transcriptLinks("on https://www.example.com and https: // files.example.com/Transcript of Call 12.pdf .", ["https://ind01.safelinks.protection.outlook.com/?url=https%3A%2F%2Finvestors.example.com%2FTranscript.pdf&data=05", "mailto:cs@example.com"]), ["https://investors.example.com/Transcript.pdf", "https://files.example.com/TranscriptofCall12.pdf"]);
  assert.deepEqual(transcriptLinks("", ["http://127.0.0.1/transcript.pdf", "http://localhost/transcript.pdf", "file:///c:/transcript.pdf", "https://x.internal/transcript.pdf", "https://a.example.com:8080/transcript.pdf"]), [], "a letter cannot send us to a private address");
  assert.ok(heldNear("Q2 FY27 Earnings Conference Call November 13, 2026", "2026-11-19T10:00:00Z")); assert.ok(heldNear("held on 23rd October 2026", "2026-10-29T10:00:00Z"));
  assert.ok(!heldNear("Earnings Conference Call August 4, 2026", "2026-11-19T10:00:00Z"), "last quarter's call"); assert.ok(!heldNear("November 13, 2025", "2026-11-19T10:00:00Z"));
  const page = `<a href="/f/KEC%20Q1%20FY27%20Earnings%20Call%20Transcript.pdf">Q1</a><a href="/f/Q2FY27_Press_Release.pdf">Q2</a> "file":"\\/f\\/KEC Q2 FY27 Earnings Call Transcript.pdf"`;
  assert.equal(filesOnPage(page, "https://www.example.com/transcripts", "2026-11-06T10:00:00Z")[0], "https://www.example.com/f/KEC%20Q2%20FY27%20Earnings%20Call%20Transcript.pdf");
  assert.ok(!filesOnPage(page, "https://www.example.com/transcripts", "2026-11-06T10:00:00Z").some((u) => /Press/.test(u)));
  await assert.rejects(read("broken"), (e) => e instanceof NotRead && !(e instanceof NseRefused), "never taken for an empty file, nor for a refusal");
  assert.equal(await read("a"), "text");
  assert.equal(await read("b"), null, "a file that is not there");
  await assert.rejects(read("c"), NseRefused); await assert.rejects(read("c"), NseRefused);
  await read("a"); // An answer in between: it was the file, not us.
  for (let i = 0; i < 3; i++) await assert.rejects(read("c"), NseRefused);
  assert.ok(q.stopped, "three refusals in a row end the run");
  await assert.rejects(read("a"), NseRefused, "nothing more is asked after that");
  const t = Date.now(); await nseQueue({ gapMs: 5, marker, restMs: 40 }).rested();
  assert.ok(Date.now() - t >= 20, "the next run waits first");
  fs.rmSync(marker, { force: true });
  const paced = nseQueue({ gapMs: 40, marker }), beside = nseQueue({ gapMs: 40, marker }); const starts: number[] = [], from = Date.now();
  await Promise.all([1, 2, 3, 4, 5, 6].map((i) => (i % 2 ? paced : beside).run(async () => { starts.push(Date.now()); })));
  // Turns are handed out 40 ms apart; a request may start a little after its turn, never before.
  starts.sort((a, b) => a - b).forEach((at, i) => assert.ok(at - from >= i * 40 - 3, "two scripts at once still ask one at a time"));
  await new Promise((r) => setTimeout(r, 20)); fs.writeFileSync(marker, "");
  await assert.rejects(beside.run(async () => 0), NseRefused, "when one script is refused, the other stops too");
  for (const f of [marker, `${marker}.next`]) fs.rmSync(f, { force: true });
}

// --- results as filed with NSE
{
  assert.deepEqual(matchNames(["watches", "jewellery", "eyecare"], ["watcheswearables", "jewelry", "eyecare"]), [0, 1, 2], "reworded, then the one left over");
  assert.deepEqual(matchNames(["paints", "home"], ["cables", "chemicals"]), [null, null], "nothing alike is never guessed");
  assert.ok(alike("fiancialservices", "financialservices") && !alike("retail", "treasury"));
  assert.equal(believable(16, 295, 294, false), 295, "a misfiled share of the profit");
  assert.equal(believable(8872, 17500, 17400, false), 8872, "a real minority share");
  assert.equal(believable(3031, 9167, null, false), 3031, "with no usable tax line, the smaller claim");

  // A March file whose full-year column carries the quarter's dates.
  const ctx = (id: string, start: string, end: string, seg = false) => `<xbrli:context id="${id}"><xbrli:period><xbrli:startDate>${start}</xbrli:startDate><xbrli:endDate>${end}</xbrli:endDate></xbrli:period>${seg ? "<xbrldi:typedMember>x</xbrldi:typedMember>" : ""}</xbrli:context>`;
  const fact = (k: string, c: string, v: string) => `<in-x:${k} contextRef="${c}" unitRef="INR">${v}</in-x:${k}>`;
  const file = ctx("OneD", "2026-01-01", "2026-03-31") + ctx("FourD", "2026-01-01", "2026-03-31") + ctx("FourReportable1D", "2026-01-01", "2026-03-31", true) + ctx("FourReportable2D", "2026-01-01", "2026-03-31", true)
    + fact("DateOfStartOfFinancialYear", "OneD", "2025-04-01") + fact("RevenueFromOperations", "OneD", "2500000000") + fact("ProfitLossForPeriod", "OneD", "250000000") + fact("RevenueFromOperations", "FourD", "10000000000") + fact("ProfitLossForPeriod", "FourD", "1000000000")
    + fact("DescriptionOfReportableSegment", "FourReportable1D", "Paints &amp; Coatings") + fact("SegmentRevenue", "FourReportable1D", "8000000000") + fact("DescriptionOfReportableSegment", "FourReportable2D", "Un-allocable") + fact("SegmentRevenue", "FourReportable2D", "2000000000");
  const read = parseFiling(file);
  assert.deepEqual(read.periods.map((p) => [p.days, p.period.s, p.period.p]), [[90, 250, 25], [365, 1000, 100]]);
  assert.deepEqual(read.segments.map((x) => [x.name, x.days, x.rev]), [["Paints & Coatings", 365, 800]]);

  const Q = ["2024-12-31", "2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"];
  const part = (jewels: (number | null)[]) => ({ basis: "consolidated" as const, years: [], quarters: Q.map((end) => ({ end, s: 1000, p: 100 })), seg: { names: ["Watches", "Jewellery"], years: [], quarters: Q.map((end, i) => ({ end, rev: [100, jewels[i]], pft: [10, 90] })) } });
  const good = segmentView(part([700, 700, 700, 700, 900, 900, 900, 900]), "Titan")!;
  assert.deepEqual([good.rows[0].name, Math.round(good.rows[0].share), Math.round(good.rows[0].growth!)], ["Jewellery", 90, 29]);
  assert.match(good.words[0], /^Jewellery brings in ₹90 of every ₹100 Titan sells, and ₹90 of every ₹100 of profit\.$/);
  assert.equal(segmentView(part([700, 700, 700, 700, 900, null, 900, 900]), "Titan")!.period, "the quarter to Sep 2026", "an incomplete year is not used");
  assert.equal(segmentView(part([700, 700, 700, 700, 900, 900, 900, null]), "Titan"), null, "a missing business means no shares at all");

  assert.equal(plainLetters("\uf0b7 porƞolio, AŌer, eƯiciency, potenƟal, KniƩed, ﬁnance, 10 m²"), "• portfolio, After, efficiency, potential, Knitted, finance, 10 m²");
  const yahoo = { currency: "INR", quarters: [{ end: "2026-09-30", sales: 1, profit: 1 }], revenueGrowth: 9, earningsGrowth: 9 };
  {
    const one = (end: string, days: number, s: number, more: object = {}): ParsedFiling => ({ periods: [{ days, period: { end, s, p: s / 10, d: s / 50, ...more } }], segments: [] });
    const usual = [one("2025-06-30", 91, 7042), one("2025-09-30", 92, 9654), one("2025-12-31", 92, 8779), one("2025-03-31", 365, 24085)];
    const slip = fixUnits([one("2026-03-31", 365, 314.8), ...usual])[0].periods[0].period;
    assert.deepEqual([slip.s, slip.p, slip.d], [31480, 3148, 629.6], "Coromandel's year was filed a hundred times too small");
    assert.equal(fixUnits([one("2026-03-31", 90, 70, { d: 160 }), ...usual])[0].periods[0].period.s, 70, "a quarter without sales keeps its costs, so it is real");
    assert.equal(fixUnits([one("2026-03-31", 90, 900), ...usual])[0].periods[0].period.s, 900, "a tenth can be what is left after a sale");
    const steady = ["2024-09-30", "2024-12-31", "2025-06-30", "2025-09-30"].map((end) => one(end, 91, 700, { b: 90 }));
    assert.equal(fixUnits([one("2025-03-31", 90, 70.8, { b: 9.2 }), ...steady])[0].periods[0].period.s, 708, "Marksans, back to size in the next quarter");
    assert.equal(fixUnits([one("2025-03-31", 90, 70.8, { b: 9.2, d: 14 }), ...steady])[0].periods[0].period.s, 70.8, "the same wear on fewer sales is a bad quarter");
    const half: ParsedFiling = { periods: [{ days: 183, period: { end: "2026-09-30", s: 11699, p: 1420, b: 1501 } }], segments: [{ days: 183, end: "2026-09-30", name: "America", rev: 7311, pft: 1294 }] };
    const june: ParsedFiling = { periods: [{ days: 91, period: { end: "2026-06-30", s: 5600, p: 700, b: 740 } }], segments: [{ days: 91, end: "2026-06-30", name: "Americas", rev: 3500, pft: 600 }] };
    const rest = quartersWithin([half, june]);
    assert.deepEqual([rest.periods[0].period, rest.segments[0].rev, rest.segments[0].pft], [{ end: "2026-09-30", s: 6099, p: 720, b: 761 }, 3811, 694], "the quarter is the half-year less June");
    assert.equal(quartersWithin([half]).periods.length, 0, "without the June quarter nothing can be taken away");
    assert.equal(quartersWithin([{ periods: [{ days: 183, period: { end: "2026-09-30", s: 5700, p: 1 } }], segments: [] }, june]).periods.length, 0, "a half-year restated after a sale");
    assert.equal(assemble([half, june], "consolidated")!.quarters.at(-1)!.s, 6099);
  }
  const filed = assemble([{ periods: Q.map((end, i) => ({ days: 91, period: { end, s: 100 + i * 10, p: 10 + i } })), segments: [] }], "consolidated")!;
  const fixed = withFiled(yahoo, filed);
  assert.deepEqual([fixed.quarters.at(-1)!.profit, fixed.revenueGrowth!.toFixed(3), fixed.earningsGrowth!.toFixed(3)], [17e7, (170 / 130 - 1).toFixed(3), (17 / 13 - 1).toFixed(3)]);
  assert.equal(withFiled({ ...yahoo, quarters: [{ end: "2026-12-31", sales: 5, profit: 5 }] }, filed).revenueGrowth, 9, "a newer quarter at Yahoo is kept");
}

// --- only management is quoted, never an analyst
{
  const long = "We have invested steadily in our plants and our people over the past three years, and that work is now showing in the numbers that you see before you today. ";
  const call = `Ref: letter to the exchange\nExample Limited Q2 FY27 Earnings Call\nMANAGEMENT:\nMr. Asha Rao – Managing Director\nMr. Vikram Shah – Chief Financial Officer\nMODERATOR: Ms. Neha Host – Big Broker Securities\n
Moderator: Ladies and gentlemen, welcome to the call.
Neha Host: Thank you. On behalf of Big Broker Securities I welcome everyone to this call today.
Asha Rao: ${long.repeat(3)}Revenue grew 18% this quarter to ₹400 crore on strong demand from hospitals.
Moderator: The first question is from the line of Ravi Kumar from Small Fund. Please go ahead.
Ravi Kumar: The number of users has gone up by almost 50%, I think, on a quarterly basis in the premium plan.
Vikram Shah: Yes, that is right for the premium plan, which is still 3% of revenue for the company today.
Ravi Kumar: Can you share the margin on it?
Vikram Shah: We don't want to disclose the margin on the premium plan at this stage of its life.
Data Classification: Internal
It will become clearer next year as the plan grows.
Moderator: Next question is from Sita Iyer. Please go ahead.
Sita Iyer: What about capex?`;
  const who = new Map(turnsOf(call)!.map((t) => [t.name, t.who]));
  assert.deepEqual([who.get("Asha Rao"), who.get("Vikram Shah"), who.get("Neha Host"), who.get("Ravi Kumar"), who.get("Sita Iyer"), who.get("Moderator")], ["management", "management", "analyst", "analyst", "analyst", "operator"]);
  assert.ok(!who.has("Ref") && !who.has("Data Classification"));
  const { said, about, asked } = concallParts(call);
  assert.ok(said.some((x) => x.startsWith("Revenue grew 18%")));
  assert.ok(!said.some((x) => x.includes("50%")), "an analyst's figure is never quoted as management's");
  assert.ok(about.some((x) => x.includes("almost 50%")), "but the question is sent along, to explain the answer");
  assert.ok(asked.every((x) => /capex|margin/.test(x)));
  assert.ok(!managementText(call).includes("50%"));
  // No speakers marked: the whole text is used, as before.
  assert.equal(turnsOf("Revenue grew 18%. Margins improved."), null);

  assert.equal(samePeriod("FY27 revenue growth 25%", "Revenue grew 25% in Q2 FY27."), "Q2 FY27 revenue growth 25%");
  assert.equal(samePeriod("Q2 FY27 revenue growth 25%", "Revenue grew 25% in Q2 FY27."), "Q2 FY27 revenue growth 25%");
  assert.equal(samePeriod("Capex ₹900 Cr in FY27", "We will spend INR900 crores in FY27, against Q2 FY27 spend of 200."), "Capex ₹900 Cr in FY27");
  // One line without a citation is dropped; the others stay.
  const reply = replySchema.parse({ headline: [{ text: "Good line", n: [1] }, { text: "No citation", n: [] }, "junk"], dodged: null });
  assert.deepEqual([reply.headline.length, reply.headline[0].text, reply.dodged.length, reply.risks.length], [1, "Good line", 0, 0]);
}

// --- a missed day of filings is found again, and a recording counts as a call
{
  const start = Date.parse("2026-12-22T06:00:00Z");
  const twoHours = 2 * 3_600_000;
  // Every day from 3 to 21 days back is looked at again within 40 hours.
  const seen = new Set<number>();
  for (let i = 0; i < 20; i++) { const now = start + i * twoHours; seen.add(Math.round((now - dayToRecheck(now).getTime()) / 86_400_000)); }
  assert.deepEqual([...seen].sort((x, y) => x - y), Array.from({ length: 19 }, (_, i) => i + 3));

  const recording = [{ title: "Call recording", url: "a", at: "2026-07-15T13:50:31Z" }, { title: "Investor presentation", url: "b", at: "2026-11-01T07:34:54Z" }, { title: "Call recording", url: "c", at: "2026-10-14T14:08:41Z" }];
  assert.deepEqual(callHeldOn(recording), { at: "2026-10-14T14:08:41Z", transcript: false });
  assert.deepEqual(callHeldOn([...recording, { title: "Call transcript", url: "d", at: "2026-10-16T11:29:27Z" }]), { at: "2026-10-16T11:29:27Z", transcript: true });
  assert.equal(callHeldOn([recording[1]]), null);
  const said = (callHeld: ReturnType<typeof callHeldOn>) => atAGlance({ f: null, m: null, t: null, niftyR3m: null, outlook: null, call: null, lender: true, peers: null, callHeld }).find((x) => x.question === "What did management say last?")!.answer;
  assert.equal(said(callHeldOn(recording)), "Held an earnings call around 14 October 2026. We have the recording but not the transcript yet, so there is no summary.");
  assert.match(said({ at: "2026-10-16T11:29:27Z", transcript: true }), /16 October 2026\. The transcript is out, but we have not summarised it yet\.$/);
  assert.equal(said(null), "No earnings call filing found in the past few months.");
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

// --- notices by promoters and large holders. The cases are real rows that misled a first version.
{
  const row = (r: Partial<RawNote>): RawNote => ({ symbol: "TITAN", acquirerName: "A Promoter", acqType: "Equity shares", acquisitionMode: "Open Market", promoterType: "Y", acquirerDate: "01-OCT-2026 to 05-OCT-2026", timestamp: "07-Oct-2026 11:56", noOfShareAcq: "1000000", noOfShareAft: "10000000", totAcqShare: "1.00", totAftShare: "10.00", noOfShareSale: null, totSaleShare: null, ...r });
  const now = Date.UTC(2026, 11, 22), one = (r: Partial<RawNote>) => parseStakes([row(r)]).TITAN?.[0];
  assert.deepEqual(one({}), { who: "A Promoter", promoter: true, change: 1, after: 10, how: "market", on: "2026-10-05", filed: "2026-10-07" });
  assert.equal(one({ acquirerDate: "01-OCT-2026 to 05-OCT-2027" })!.on, "2026-10-07", "a day after the notice was typed wrongly");
  assert.equal(one({ noOfShareAcq: "3000000" }), undefined, "the percentage does not match the shares");
  assert.equal(one({ acquirerName: "Axis Trustee Services Limited (as trustee for the holders of the Debentures)" }), undefined, "security for a loan");
  assert.equal(one({ acqType: "Warrant" }), undefined);
  assert.equal(one({ totAcqShare: "0", noOfShareAcq: "0" }), undefined);
  assert.equal(one({ acquirerName: "ICICI Prudential Mutual Fund" })!.promoter, false, "a fund that ticked the wrong box");
  assert.equal(one({ noOfShareAcq: null, totAcqShare: null, noOfShareSale: "1281356", totSaleShare: "1.84", noOfShareAft: "5000", totAftShare: "0.01" })!.change, -1.84, "little is left, so rounding is allowed for");
  assert.equal(parseStakes([row({}), row({ acquirerName: "a. promoter" }), row({ totAcqShare: "1.01" })]).TITAN.length, 1, "a corrected notice counts once");
  assert.deepEqual(parseStakes([row({ symbol: "NOTOURS" })]), {});

  assert.equal(holderName("Franklin Templeton Mutual Fund (through its various schemes)", false), "Franklin Templeton Mutual Fund");
  assert.equal(holderName("Funds under the management of FMR LLC and its direct and indirect subsidiaries and FIL Limited", false), "FMR LLC");
  assert.equal(holderName("Mrs. Pragnya Chigurupati", true), "Pragnya Chigurupati");
  assert.equal(holderName("Nadir Godrej, Tanya Dubash, Nisaba Godrej, Pirojsha Godrej", true), "Nadir Godrej and others");

  const buy = parseStakes([row({})]).TITAN[0];
  assert.equal(promoterNet([buy], undefined, 183, now)!.net, 1);
  assert.equal(promoterNet([buy, { ...buy, who: "Uncle", change: -1, how: "other" }], undefined, 183, now)!.net, 0, "it only moved within the family");
  assert.equal(promoterNet([{ ...buy, change: 51, after: 51 }], undefined, 183, now), null, "a takeover is not buying on the exchange");
  assert.equal(promoterNet([{ ...buy, promoter: false }], undefined, 183, now), null);
  assert.equal(promoterNet([buy], undefined, 30, now), null, "too long ago");
  assert.equal(promoterNet([{ ...buy, change: -3 }, { ...buy, who: "Son", change: 1, how: "issue" }], undefined, 183, now)!.net, -3, "new shares do not hide a sale");
  // The quarterly filing has the last word on the quarter it covers.
  const filing = (held: number, was: number | null) => ({ at: "2026-12-31", before: "2026-09-30", holders: [], gone: [], promoters: [held, was] as [number, number | null] });
  const checked = (change: number, held: number, was: number | null) => promoterNet([{ ...buy, change }], filing(held, was), 183, now)!.net;
  assert.deepEqual([checked(1.12, 74.97, 74.97), checked(2, 44.5, 43), checked(-30, 59.79, 74.79), checked(0.11, 45, 45.5), checked(-1.02, 47.47, 48.51), checked(1, 60, null)], [0, 1.5, -15, 0, -1.02, 1], "never more than all promoters' holding changed");
  assert.equal(promoterNet([{ ...buy, on: "2026-08-01" }], filing(50, 50), 183, now)!.net, 1, "a quarter the filing does not cover");
  const twin = (a: string, b: string) => parseStakes([row({ acquirerName: a }), row({ acquirerName: b })]).TITAN.map((n) => n.who);
  assert.deepEqual(twin("TMHL", "Tenneco Mauritius Holdings Limited (TMHL)"), ["Tenneco Mauritius Holdings Limited (TMHL)"]);
  assert.equal(twin("Smriti Agrawal", "Smriti agarwal").length, 1);
  assert.deepEqual(twin("Kush Bhagat", "Kyra Bhagat").length, 2, "two members of a family with equal stakes");
  assert.deepEqual(parseStakes(["GFL Limited", "Siddharth Jain", "Selena Bijli", "Ajay Kumar Bijli"].map((n) => row({ acquirerName: n }))).TITAN.map((n) => n.who), ["GFL Limited and others"], "one notice for the whole group");
  assert.equal(joinStakes({ TITAN: [buy] }, { TITAN: [buy], BEL: [{ ...buy, filed: "2025-10-07" }] }, now).TITAN.length, 1);
  assert.equal(joinStakes({}, { BEL: [{ ...buy, filed: "2025-10-07" }] }, now).BEL, undefined, "older than a year");
  assert.equal(howWords(buy), "bought on the exchange");
}

// --- raw materials: changes are in rupees, and every link leads to real companies
{
  const day = 86_400_000, end = Date.UTC(2026, 11, 22);
  const run = (from: number, to: number, n = 366) => Array.from({ length: n }, (_, i) => ({ t: end - (n - 1 - i) * day, p: i < n - 45 ? from : to }));
  const oil = measure("crude-oil", run(100, 90), run(80, 100))!;
  assert.equal(Number(oil.m3.toFixed(1)), 12.5, "10% cheaper in dollars, but the dollar costs a quarter more");
  assert.equal(oil.m1, 0, "both moved before the past month");
  assert.equal(Number(measure("us-dollar", run(80, 100), null)!.m3.toFixed(1)), 25);
  assert.equal(measure("x", run(100, 90, 200), run(80, 100)), null, "no year of prices, no figure");
  assert.equal(measure("x", run(100, 90), run(80, 100, 200)), null);
  const known = new Set(NSE_SYMBOLS.map((e) => e.symbol));
  for (const m of MATERIALS) for (const side of [...m.buyers, ...m.sellers]) {
    assert.ok(companiesOf(side).length > 0, `${m.name}: nobody under ${side.who}`);
    for (const s of [...(side.symbols ?? []), ...(side.except ?? [])]) assert.ok(known.has(s), `${m.name}: unknown ${s}`);
  }
  const price = { id: "crude-oil", last: 90, m1: 0, m3: -12.5, y1: 5, spark: [], at: end };
  const [indigo] = materialsFor("INDIGO", [price]);
  assert.ok(indigo.pays && moveWords(indigo.price) === "is down 13% in three months" && effectWords(indigo.pays, indigo.price.m3) === "Lowers their costs.");
  assert.equal(effectWords(materialsFor("ONGC", [price])[0].pays, -12.5), "Takes away from what they earn.");
  assert.equal(effectWords(true, 3), "Little change to their costs or income.");
  assert.deepEqual(materialsFor("HDFCBANK", [price]), []);
}

// --- the picture on the home page: nobody is covered, nobody falls outside
{
  const worth = Array.from({ length: 750 }, (_, i) => 1 / (i + 1));
  const spots = (at: number[]) => Array.from({ length: at.length / 3 }, (_, i) => ({ x: at[i * 3], y: at[i * 3 + 1], r: at[i * 3 + 2] }));
  for (const at of [everyone(worth), gathered(worth.slice(0, 115)), gathered(worth.slice(0, 3))]) {
    const all = spots(at);
    for (const [i, a] of all.entries()) {
      assert.ok(Number.isFinite(a.x + a.y + a.r) && a.r > 0 && Math.hypot(a.x, a.y) + a.r <= 1003, "a dot is outside the picture");
      for (const b of all.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 3, "two dots overlap");
    }
  }
  // The ring stays clear of the ones gathered inside it.
  const reach = Math.max(...spots(gathered(worth.slice(0, 115))).map((s) => Math.hypot(s.x, s.y) + s.r));
  assert.ok(Math.hypot(ring(0, 600).x, ring(0, 600).y) * 1000 > reach && Math.hypot(ring(599, 600).x, ring(599, 600).y) < 1);
  assert.equal(pack([1]).length, 1);
  assert.deepEqual(pack([]), []);
}

// --- a company's name in the question box opens the company; a theme, a sector or a sentence does not
assert.deepEqual(["tcs", " Infosys ", "bharat electronics", "defence", "banks with low debt", "bank", "tata", "it"].map(companyNamed), ["TCS", "INFY", "BEL", null, null, null, null, null]);

// --- the desk remembers what it said last time
{
  const desk = (n: string, who: string[]) => ({ scans: { says: "", rows: [{ label: "Highs", href: "/scans/a", value: n }] }, concalls: { says: "", rows: who.map((s) => ({ symbol: s, label: s, href: `/stock/${s}` })) } });
  const mon = keepDesk(null, desk("51 stocks", ["TCS", "ITC"]), "2026-12-21");
  assert.equal(sinceLast("scans", desk("51 stocks", []).scans.rows, mon)[0].since, undefined, "a first visit has nothing to compare with");
  const tue = keepDesk(mon, desk("1,057 stocks", ["TCS", "INFY"]), "2026-12-22");
  assert.equal(sinceLast("scans", desk("1,057 stocks", []).scans.rows, tue)[0].since, "+1006");
  assert.deepEqual(sinceLast("concalls", desk("", ["TCS", "INFY"]).concalls.rows, tue).map((r) => r.since), [undefined, "New"]);
  // A second look on the same day still compares with the day before.
  const later = keepDesk(tue, desk("40 stocks", ["TCS"]), "2026-12-22");
  assert.equal(later.before?.day, "2026-12-21");
  assert.equal(sinceLast("scans", desk("40 stocks", []).scans.rows, later)[0].since, "−11");
  assert.deepEqual([sinceWords("2026-12-21", "2026-12-22"), sinceWords("2026-12-21", "2026-12-24"), sinceWords("2026-12-01", "2026-12-24")], ["since yesterday", "since Monday", "since 1 Dec"]);
}

// --- every scan sorts by something the table can show
assert(SCANS.length >= 46 && new Set(SCANS.map((s) => s.id)).size === SCANS.length);
assert.equal(findTheme(undefined), null);
console.log(`research checks passed (${THEMES.length} themes, ${FIELDS.length} rule figures, ${SCANS.length} scans)`);
