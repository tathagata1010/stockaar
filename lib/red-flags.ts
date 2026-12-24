// Things in a company's accounts worth a second look. Fixed rules over filed figures, each
// with its limit written down, so anyone can check the answer. A flag is a question to ask,
// never proof that something is wrong.
import type { Filed } from "./filed-results";
import type { YearFigures } from "./statements";

export type AccountCheck = {
  id: string;
  /** What was checked, in plain words. */
  title: string;
  /** Null when the figures needed are missing. */
  flagged: boolean | null;
  /** The company's own numbers. */
  found: string;
  /** Why anyone should care. */
  why: string;
  /** The rule, so it can be checked. */
  rule: string;
};

const has = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const cr = (v: number) => `₹${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v)).toLocaleString("en-IN")} Cr`;
const of100 = (v: number) => `₹${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v)).toLocaleString("en-IN")}`;
const fy = (y: string) => `FY${y.slice(2, 4)}`;

/** Null for lenders: these rules read a bank's ordinary business as trouble. */
export function accountChecks(years: YearFigures[], filed: Filed | undefined, lender: boolean): AccountCheck[] | null {
  if (lender || years.length < 3) return null;
  const now = years[years.length - 1];
  const then = years[years.length - 3];
  const last3 = years.slice(-3);
  const gap = Number(now.y.slice(0, 4)) - Number(then.y.slice(0, 4));
  if (gap !== 2) return null;
  const total = (k: keyof Omit<YearFigures, "y">) => (last3.every((y) => has(y[k])) ? last3.reduce((sum, y) => sum + y[k]!, 0) : null);
  const checks: AccountCheck[] = [];
  const add = (id: string, title: string, why: string, rule: string, result: [boolean, string] | null) =>
    checks.push({ id, title, why, rule, flagged: result ? result[0] : null, found: result ? result[1] : "Not enough figures to tell" });
  const days = (part: number | undefined, sales: number | undefined) => (has(part) && has(sales) && sales > 0 ? (part / sales) * 365 : null);

  const profit = total("profit"), ocf = total("ocf"), fcf = total("fcf");
  add("cash", "Profit that arrived as cash", "Profit can be written down before the money comes in. If it keeps not coming in, the profit may not be real.",
    "Flagged when cash from the business is under half of net profit, three years added up",
    has(profit) && has(ocf) && profit > 0 ? [ocf < profit * 0.5, ocf < 0 ? `The business used up ${cr(ocf)} of cash while reporting ${cr(profit)} of profit` : `${of100((ocf / profit) * 100)} of cash for every ₹100 of profit over three years`] : null);

  const due = days(now.dues, now.sales), dueThen = days(then.dues, then.sales);
  add("dues", "How fast customers pay", "When customers take longer to pay, some of those sales may have been pushed out early, or may never be paid.",
    "Flagged when it takes at least 20 days and a third longer than two years before",
    has(due) && has(dueThen) ? [due - dueThen >= 20 && due > dueThen * 1.33, `${Math.round(due)} days to be paid, against ${Math.round(dueThen)} in ${fy(then.y)}`] : null);

  const shelf = days(now.stock, now.sales), shelfThen = days(then.stock, then.sales);
  add("stock", "Goods lying unsold", "Goods that sit longer can mean weaker demand, and may later have to be written off.",
    "Flagged when stock lasts at least 25 days and a third longer than two years before",
    has(shelf) && has(shelfThen) ? [shelf - shelfThen >= 25 && shelf > shelfThen * 1.33, `${Math.round(shelf)} days of sales in stock, against ${Math.round(shelfThen)} in ${fy(then.y)}`] : null);

  const official = filed?.years.find((y) => y.end.startsWith(now.y));
  const { o: other, b: before, t: tax, x: oneOff } = official ?? {};
  add("other", "Profit from the actual business", "Interest on deposits and gains on investments are not the business you would be buying.",
    "Flagged when other income is over 40% of profit before tax",
    has(other) && has(before) && before > 0 ? [other / before > 0.4, `Other income was ${of100((other / before) * 100)} of every ₹100 of profit before tax in ${fy(now.y)}`] : null);
  add("oneoff", "One-off gains and losses", "A gain that will not repeat makes one year look better than the business is.",
    "Flagged when one-off items are over 20% of profit before tax",
    official && has(before) && before !== 0 ? (has(oneOff) && oneOff !== 0 ? [Math.abs(oneOff / before) > 0.2, `A one-off ${oneOff > 0 ? "gain" : "loss"} of ${cr(oneOff)} in ${fy(now.y)}`] : [false, `None reported in ${fy(now.y)}`]) : null);
  add("tax", "Tax in line with profit", "Companies in India usually pay about 25%. Much less can mean old losses being used up, a tax holiday, or profit the tax office does not see.",
    "Flagged when tax is under 10% of profit before tax",
    has(tax) && has(before) && before > 0 ? [tax / before < 0.1, tax < 0 ? `A tax credit of ${cr(tax)} added to profit in ${fy(now.y)}` : `Tax was ${of100((tax / before) * 100)} of every ₹100 of profit in ${fy(now.y)}`] : null);

  add("interest", "Room to pay interest", "With little room, one bad year can leave a company unable to pay its lenders.",
    "Flagged when operating profit is under twice the interest",
    has(now.interest) && now.interest > 0 && has(now.ebit) ? [now.ebit < now.interest * 2, now.ebit <= 0 ? "No operating profit to pay it from" : `Operating profit covers interest ${now.ebit / now.interest > 99 ? "more than 99" : (now.ebit / now.interest).toFixed(1)} times`] : has(now.debt) && now.debt === 0 ? [false, "It has no borrowings"] : null);

  const debtUp = has(now.debt) && has(then.debt) && then.debt > 0 ? now.debt / then.debt - 1 : null;
  const salesUp = has(now.sales) && has(then.sales) && then.sales > 0 ? now.sales / then.sales - 1 : null;
  const heavy = has(now.debt) && has(now.equity) && now.equity > 0 && now.debt > now.equity * 0.5;
  add("debt", "Borrowing faster than it grows", "Debt that grows quicker than sales has to be repaid from a business that has not grown to match.",
    "Flagged when debt is over half of shareholders' money and grew at least 25 points more than sales in two years",
    has(now.debt) && now.debt === 0 ? [false, "It has no borrowings"] : has(debtUp) && has(salesUp) ? [heavy && debtUp - salesUp >= 0.25, !heavy && has(now.debt) && has(now.equity) && now.equity > 0 ? `Owes only ${of100((now.debt / now.equity) * 100)} for every ₹100 of shareholders' money` : `Debt ${debtUp >= 0 ? "up" : "down"} ${Math.round(Math.abs(debtUp) * 100)}% in two years, sales ${salesUp >= 0 ? "up" : "down"} ${Math.round(Math.abs(salesUp) * 100)}%`] : null);

  // Counting shares would flag every bonus issue. Money from shareholders shows up as
  // their funds growing by more than the profits that were kept.
  const kept = last3.slice(1).every((y) => has(y.profit)) ? last3.slice(1).reduce((sum, y) => sum + y.profit!, 0) : null;
  const raised = has(now.equity) && has(then.equity) && then.equity > 0 && has(kept) ? now.equity - then.equity - Math.max(0, kept) : null;
  const more = has(now.shares) && has(then.shares) && then.shares > 0 ? now.shares / then.shares - 1 : null;
  add("shares", "Selling new shares", "Each new share makes your part of the company smaller.",
    "Flagged when shares grew over 5% in two years and brought in over 10% of shareholders' money",
    has(raised) && has(more) ? [more > 0.05 && raised > then.equity! * 0.1, more > 0.05 && raised > then.equity! * 0.1 ? `About ${cr(raised)} raised from shareholders in two years` : "No large share sale in two years"] : null);

  add("spend", "Living within its means", "A company that spends more than it earns every year needs lenders or shareholders to keep paying.",
    "Flagged when cash left after spending on plants was negative in each of three years",
    last3.every((y) => has(y.fcf)) && has(fcf) ? [last3.every((y) => y.fcf! < 0), last3.every((y) => y.fcf! < 0) ? `Short by ${cr(fcf)} over three years` : `${fcf >= 0 ? `${cr(fcf)} left over` : `Short by ${cr(fcf)}`} across three years`] : null);

  return checks.filter((c) => c.flagged !== null).length >= 6 ? checks : null;
}

export const flagsOf = (checks: AccountCheck[] | null) => checks?.filter((c) => c.flagged) ?? [];
