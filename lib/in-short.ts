// The few things worth knowing first about a company, each with its figure. Screener.in
// calls these pros and cons. Every line comes from a fixed rule over reported figures.
import type { CompanyMetrics } from "./company-metrics";
import type { Fundamentals } from "./fundamentals";
import type { Sector } from "./nse-symbols";
import type { Outlook } from "./outlook-view";
import type { StockTechnical } from "./technical-universe";

export type Point = { text: string; section: string };
type Rule = { when: boolean; text: () => string; section: string; weight: number };

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const p = (v: number) => `${Math.round(v)}%`;
/** Above this, a yearly rate comes from a tiny starting figure and says little. */
const SANE = 100;

export function inShort(input: { f: Fundamentals | null; m: CompanyMetrics | null | undefined; t: StockTechnical | null | undefined; outlook: Outlook | null | undefined; changes?: { raised: number; cut: number }; sector: Sector }): { good: Point[]; watch: Point[] } {
  const { f, m, t, outlook, changes, sector } = input;
  const lender = sector === "Banks" || sector === "NBFC" || sector === "Insurance";
  const pct = (v: number | undefined) => (has(v) ? v * 100 : null);
  const roe = pct(f?.returnOnEquity);
  const dy = pct(f?.dividendYield);
  const qProfit = pct(f?.earningsGrowth);

  const good: Rule[] = [
    { when: has(m?.profit3) && m!.profit3 >= 15 && m!.profit3 <= SANE, text: () => `Profit grew ${p(m!.profit3!)} a year over three years`, section: "financials", weight: 5 },
    { when: has(m?.sales3) && m!.sales3 >= 15 && m!.sales3 <= SANE, text: () => `Sales grew ${p(m!.sales3!)} a year over three years`, section: "financials", weight: 4 },
    { when: !lender && has(m?.roce) && m!.roce >= 20, text: () => `Earns ${p(m!.roce!)} a year on the money it uses`, section: "financials", weight: 4 },
    { when: lender && has(roe) && roe >= 15, text: () => `Earns ${p(roe!)} a year on shareholders' money`, section: "fundamentals", weight: 4 },
    { when: !lender && has(f?.debtToEquity) && f!.debtToEquity! < 10, text: () => "Has almost no debt", section: "financials", weight: 3 },
    { when: has(m?.cash) && m!.cash >= 100, text: () => `Collected ${p(m!.cash!)} of its profit as cash over three years`, section: "financials", weight: 3 },
    { when: has(m?.fscore) && m!.fscore >= 7, text: () => `Healthier than a year ago on ${m!.fscore} of 9 counts`, section: "financials", weight: 3 },
    { when: has(dy) && dy >= 2, text: () => `Pays ${dy!.toFixed(1)}% of its price a year in dividends`, section: "corporate-actions", weight: 2 },
    { when: (changes?.raised ?? 0) > 0 && !changes?.cut, text: () => `Raised ${changes!.raised === 1 ? "a target" : `${changes!.raised} targets`} on the latest call`, section: "outlook", weight: 5 },
    { when: outlook?.view === "upbeat", text: () => "Management gave growth targets with figures, and no warnings", section: "outlook", weight: 3 },
    { when: has(m?.implied) && has(m?.profit3) && m!.profit3 > 0 && m!.profit3 <= SANE && m!.implied! < m!.profit3 - 3, text: () => `Its price assumes ${p(m!.implied!)} growth; it has managed ${p(m!.profit3!)}`, section: "priced-in", weight: 4 },
    { when: has(t?.strength) && t!.strength! >= 80, text: () => `Share price has beaten ${t!.strength} in 100 stocks lately`, section: "overview", weight: 2 },
    { when: has(qProfit) && qProfit >= 25 && qProfit <= 1000, text: () => `Latest quarter's profit up ${p(qProfit!)} on a year ago`, section: "financials", weight: 3 },
  ];
  const watch: Rule[] = [
    { when: (changes?.cut ?? 0) > 0, text: () => `Cut ${changes!.cut === 1 ? "a target" : `${changes!.cut} targets`} on the latest call`, section: "outlook", weight: 5 },
    { when: outlook?.view === "careful", text: () => "Management warned at least as often as it promised", section: "outlook", weight: 4 },
    { when: has(m?.profit3) && m!.profit3 < 0, text: () => `Profit shrank ${p(-m!.profit3!)} a year over three years`, section: "financials", weight: 5 },
    { when: has(qProfit) && qProfit <= -15, text: () => `Latest quarter's profit down ${p(-qProfit!)} on a year ago`, section: "financials", weight: 4 },
    { when: !lender && has(m?.roce) && m!.roce < 8, text: () => `Earns only ${p(m!.roce!)} a year on the money it uses`, section: "financials", weight: 3 },
    { when: !lender && has(f?.debtToEquity) && f!.debtToEquity! > 150, text: () => `Owes ₹${Math.round(f!.debtToEquity!)} for every ₹100 its shareholders own`, section: "financials", weight: 4 },
    { when: has(m?.cash) && m!.cash < 50, text: () => `Collected only ${p(m!.cash!)} of its profit as cash over three years`, section: "financials", weight: 4 },
    { when: has(m?.icov) && m!.icov < 2, text: () => (m!.icov! <= 0 ? "No operating profit to pay its interest from" : `Operating profit is only ${m!.icov!.toFixed(1)} times its interest`), section: "financials", weight: 4 },
    { when: has(m?.shares3) && m!.shares3 > 15, text: () => `Issued ${p(m!.shares3!)} more shares in three years`, section: "financials", weight: 3 },
    { when: has(m?.fscore) && m!.fscore <= 3, text: () => `Weaker than a year ago on ${9 - m!.fscore!} of 9 counts`, section: "financials", weight: 3 },
    { when: has(m?.implied) && has(m?.profit3) && m!.implied! > Math.max(0, m!.profit3) + 10, text: () => `Its price assumes ${p(m!.implied!)} growth a year; it has managed ${p(m!.profit3!)}`, section: "priced-in", weight: 4 },
    { when: has(f?.trailingPE) && f!.trailingPE! > 80, text: () => `Priced at ${Math.round(f!.trailingPE!)} years of current profit`, section: "priced-in", weight: 3 },
    { when: has(f?.profitMargin) && f!.profitMargin! < 0, text: () => "Lost money over the past year", section: "financials", weight: 5 },
    { when: has(t?.gapFromHigh) && t!.gapFromHigh >= 40, text: () => `Share price is ${p(t!.gapFromHigh)} below its one-year high`, section: "overview", weight: 2 },
  ];
  const pick = (rules: Rule[]) => rules.filter((r) => r.when).sort((a, b) => b.weight - a.weight).slice(0, 4).map((r) => ({ text: r.text(), section: r.section }));
  return { good: pick(good), watch: pick(watch) };
}
