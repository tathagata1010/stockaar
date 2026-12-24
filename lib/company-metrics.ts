// What four years of statements say about a company. Plain arithmetic, so every
// figure can be checked against the statements shown on the stock page.
import type { Fundamentals } from "./fundamentals";
import type { Sector } from "./nse-symbols";
import type { Filed } from "./filed-results";
import { growthPricedIn } from "./priced-in";
import { accountChecks, flagsOf } from "./red-flags";
import type { YearFigures } from "./statements";

export type CompanyMetrics = {
  /** Piotroski score, 0 to 9. */
  fscore: number | null;
  /** Operating profit on money put to work, %. */
  roce: number | null;
  /** Operating profit divided by interest. */
  icov: number | null;
  /** Growth a year over the last three years, %. */
  sales3: number | null;
  profit3: number | null;
  /** Cash received from the business as % of reported profit, three years added up. */
  cash: number | null;
  /** Free cash flow as % of market value, three-year average. */
  fcfy: number | null;
  /** Change in debt over three years, %. Negative means it was cut. */
  debt3: number | null;
  /** Change in the number of shares over three years, %. */
  shares3: number | null;
  /** Sales and profit both rose in every year we have. */
  steady: boolean;
  /** Yearly profit growth the price assumes, %. */
  implied: number | null;
  /** Place in the Magic Formula ranking, 1 is best. */
  magic: number | null;
  /** How many accounting checks raised a flag. Null when they could not be run. */
  flags: number | null;
};

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const round = (v: number | null, d = 1) => (has(v) ? Number(v.toFixed(d)) : null);
export const isLender = (s: Sector) => s === "Banks" || s === "NBFC" || s === "Insurance";

/** The year three before the latest, or null when the gap is not three years. */
function threeYears(years: YearFigures[]): [YearFigures, YearFigures] | null {
  const last = years[years.length - 1];
  const first = last && years.find((y) => Number(last.y.slice(0, 4)) - Number(y.y.slice(0, 4)) === 3);
  return first ? [first, last] : null;
}

const yearly = (from: number | undefined, to: number | undefined) => (has(from) && has(to) && from > 0 && to > 0 ? ((to / from) ** (1 / 3) - 1) * 100 : null);
const change = (from: number | undefined, to: number | undefined) => (has(from) && has(to) && from > 0 ? (to / from - 1) * 100 : null);

/** A share count that exactly doubled, or grew five or ten times, was split. Nobody bought new shares. */
const wasSplit = (years: YearFigures[]) => years.slice(1).some((y, i) => {
  const times = has(y.shares) && has(years[i].shares) && years[i].shares! > 0 ? y.shares / years[i].shares! : 1;
  return times > 1.9 && Math.abs(times - Math.round(times)) < 0.01;
});

export type HealthTest = { question: string; pass: boolean; detail: string };

/** Piotroski's nine questions, worded for people who have never heard of him. Null for lenders, or when figures are missing. */
export function healthTests(years: YearFigures[], lender: boolean): HealthTest[] | null {
  const now = years[years.length - 1];
  const was = years[years.length - 2];
  if (lender || !now || !was) return null;
  const tests: (HealthTest | null)[] = [];
  const add = (question: string, values: (number | undefined)[], make: (...v: number[]) => [boolean, string]) => {
    if (!values.every(has)) return tests.push(null);
    const [pass, detail] = make(...(values as number[]));
    if (!Number.isFinite(Number(pass))) return tests.push(null);
    tests.push({ question, pass, detail });
  };
  const cr = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")} Cr`;
  const p = (v: number) => `${(v * 100).toFixed(1)}%`;
  add("Did it make a profit?", [now.profit], (n) => [n > 0, n > 0 ? `${cr(n)} profit` : `${cr(-n)} loss`]);
  add("Did real cash come in?", [now.ocf], (c) => [c > 0, c > 0 ? `${cr(c)} received from the business` : `${cr(-c)} paid out by the business`]);
  add("Was the cash more than the profit?", [now.ocf, now.profit], (c, n) => [c > n, `${cr(c)} cash against ${cr(n)} profit`]);
  add("Did it earn more on what it owns?", [now.profit, now.assets, was.profit, was.assets], (n, a, n0, a0) => [n / a > n0 / a0, `${p(n / a)}, from ${p(n0 / a0)}`]);
  add("Did long-term debt shrink?", [now.ltd ?? 0, now.assets, was.ltd ?? 0, was.assets], (d, a, d0, a0) => [d / a <= d0 / a0, d === 0 && d0 === 0 ? "It has none" : `${p(d / a)} of what it owns, from ${p(d0 / a0)}`]);
  add("Can it pay this year's bills more easily?", [now.ca, now.cl, was.ca, was.cl], (a, l, a0, l0) => [a / l > a0 / l0, `₹${(a / l).toFixed(2)} at hand for each ₹1 due, from ₹${(a0 / l0).toFixed(2)}`]);
  add("Did it avoid issuing new shares?", [now.shares, was.shares], (s, s0) => [s <= s0 * 1.005, s <= s0 * 1.005 ? "Number of shares did not rise" : `${p(s / s0 - 1)} more shares`]);
  add("Did it keep more from each sale?", [now.gross, now.sales, was.gross, was.sales], (g, s, g0, s0) => [g / s > g0 / s0, `${p(g / s)} gross margin, from ${p(g0 / s0)}`]);
  add("Did it sell more for what it owns?", [now.sales, now.assets, was.sales, was.assets], (s, a, s0, a0) => [s / a > s0 / a0, `₹${(s / a).toFixed(2)} of sales per ₹1 owned, from ₹${(s0 / a0).toFixed(2)}`]);
  const known = tests.filter((t): t is HealthTest => !!t);
  // A score out of nine from seven answers would not mean the same thing.
  return known.length === 9 ? known : null;
}

export function companyMetrics(raw: YearFigures[], f: Fundamentals | null, sector: Sector, filed?: Filed): CompanyMetrics {
  const lender = isLender(sector);
  const years = withSales(raw, f);
  const last = years[years.length - 1];
  const span = threeYears(years);
  const recent = years.slice(-3);
  const sum = (k: "ocf" | "profit" | "fcf") => (recent.length === 3 && recent.every((y) => has(y[k])) ? recent.reduce((t, y) => t + y[k]!, 0) : null);
  const profit = sum("profit");
  const ocf = sum("ocf");
  const fcf = sum("fcf");
  const value = has(f?.marketCap) ? f!.marketCap! / 1e7 : null;
  const tests = healthTests(years, lender);
  const checks = accountChecks(years, filed, lender);
  const used = has(last?.assets) && has(last?.cl) ? last!.assets - last!.cl : null;
  return {
    fscore: tests ? tests.filter((t) => t.pass).length : null,
    roce: lender || !has(last?.ebit) || !used || used <= 0 ? null : round((last!.ebit! / used) * 100),
    icov: lender || !has(last?.ebit) || !has(last?.interest) || last!.interest! <= 0 ? null : round(last!.ebit! / last!.interest!),
    sales3: span ? round(yearly(span[0].sales, span[1].sales)) : null,
    profit3: span ? round(yearly(span[0].profit, span[1].profit)) : null,
    cash: lender || !has(ocf) || !has(profit) || profit <= 0 ? null : round((ocf / profit) * 100, 0),
    fcfy: lender || !has(fcf) || !value ? null : round((fcf / 3 / value) * 100),
    debt3: lender || !span || !has(span[0].debt) || !has(span[1].equity) || span[0].debt < span[1].equity * 0.1 ? null : round(change(span[0].debt, span[1].debt), 0),
    shares3: span && !wasSplit(years) ? round(change(span[0].shares, span[1].shares)) : null,
    steady: years.length >= 4 && years.slice(1).every((y, i) => has(y.sales) && has(y.profit) && has(years[i].sales) && has(years[i].profit) && y.sales > years[i].sales! && y.profit > years[i].profit! && years[i].profit! > 0),
    implied: round(growthPricedIn(f?.trailingPE)),
    magic: null,
    flags: checks ? flagsOf(checks).length : null,
  };
}

/** The statement feed sometimes leaves out sales, which the results feed has by financial year. */
export function withSales(years: YearFigures[], f: Fundamentals | null): YearFigures[] {
  if (f?.currency && f.currency !== "INR") return years;
  return years.map((y) => {
    const other = has(y.sales) ? undefined : f?.years?.find((r) => r.end.slice(0, 4) === y.y.slice(0, 4))?.sales;
    return has(other) ? { ...y, sales: other / 1e7 } : y;
  });
}

type Ranked = { symbol: string; sector: Sector; marketCap?: number; last?: YearFigures };

/**
 * Joel Greenblatt's Magic Formula: rank companies by how cheap they are against
 * operating profit (which leaves out one-off gains), rank them again by return on the capital they use, add the two.
 */
export function magicRanks(companies: Ranked[], minCr = 1000): Map<string, number> {
  const scored = companies.flatMap(({ symbol, sector, marketCap, last: y }) => {
    if (isLender(sector) || !y || !has(marketCap) || marketCap / 1e7 < minCr || !has(y.op) || y.op <= 0) return [];
    const value = marketCap / 1e7 + (y.debt ?? 0) - (y.cash ?? 0);
    if (!has(y.ca) || !has(y.cl) || !has(y.ppe) || value <= 0) return [];
    const capital = Math.max(0, y.ca - (y.cash ?? 0) - (y.cl - Math.max(0, (y.debt ?? 0) - (y.ltd ?? 0)))) + y.ppe;
    return capital > 0 ? [{ symbol, cheap: y.op / value, good: y.op / capital }] : [];
  });
  const place = (key: "cheap" | "good") => new Map([...scored].sort((a, b) => b[key] - a[key]).map((c, i) => [c.symbol, i + 1]));
  const cheap = place("cheap");
  const good = place("good");
  const total = scored.map((c) => ({ symbol: c.symbol, sum: cheap.get(c.symbol)! + good.get(c.symbol)! })).sort((a, b) => a.sum - b.sum);
  return new Map(total.map((c, i) => [c.symbol, i + 1]));
}
