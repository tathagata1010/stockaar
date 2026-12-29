// The sums behind the calculators. Pure arithmetic, checked in scripts/check-calculators.mts.
import { CESS, NEW_SLABS, OLD_SLABS, REBATE, STANDARD, SURCHARGE } from "./rates";

/** What a loan costs a month. */
export function emi(loan: number, rate: number, months: number): number {
  const i = rate / 1200;
  return i === 0 ? loan / months : (loan * i * (1 + i) ** months) / ((1 + i) ** months - 1);
}
/** The loan a monthly amount can carry. */
export const loanFor = (monthly: number, rate: number, months: number) => { const i = rate / 1200; return i === 0 ? monthly * months : (monthly * ((1 + i) ** months - 1)) / (i * (1 + i) ** months); };

export type LoanMonth = { interest: number; principal: number; left: number };
/** Month by month until it is repaid. `extra` is paid on top: every month, and once a year. Null when the payment does not even cover the interest. */
export function repay(loan: number, rate: number, monthly: number, extra: { month?: number; year?: number; once?: number } = {}): LoanMonth[] | null {
  const i = rate / 1200, out: LoanMonth[] = [];
  let left = loan;
  for (let m = 1; left > 0.5 && m <= 1200; m++) {
    const interest = left * i, pay = Math.min(left + interest, monthly + (extra.month ?? 0) + (m === 1 ? extra.once ?? 0 : 0) + (m % 12 === 0 ? extra.year ?? 0 : 0));
    if (pay <= interest) return null;
    left -= pay - interest;
    out.push({ interest, principal: pay - interest, left });
  }
  return out;
}
/** Yearly totals of a list of months. */
export const byYear = <T>(months: T[], of: (m: T) => [number, number]) => Array.from({ length: Math.ceil(months.length / 12) }, (_, y) => months.slice(y * 12, y * 12 + 12).reduce(([a, b], m) => { const [x, z] = of(m); return [a + x, b + z] as [number, number]; }, [0, 0] as [number, number]));

/** The rate at which money in and money out balance, found by halving. `at` is in years. */
export function rateOf(flows: { at: number; amount: number }[]): number | null {
  const worth = (r: number) => flows.reduce((sum, f) => sum + f.amount / (1 + r) ** f.at, 0);
  if (!flows.some((f) => f.amount > 0) || !flows.some((f) => f.amount < 0)) return null;
  let lo = -0.9999, hi = 10;
  if (worth(lo) * worth(hi) > 0) return null;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (worth(lo) * worth(mid) <= 0) hi = mid; else lo = mid; }
  return ((lo + hi) / 2) * 100;
}
/** The first month, up to a hundred years, at which `test` is true. */
export function monthWhen(test: (m: number) => boolean): number | null { for (let m = 0; m <= 1200; m++) if (test(m)) return m; return null; }

const bySlab = (income: number, slabs: [number, number][]) => { let tax = 0, from = 0; for (const [upTo, rate] of slabs) { if (income > from) tax += ((Math.min(income, upTo) - from) * rate) / 100; from = upTo; } return tax; };
export type Regime = "new" | "old";
export type Age = keyof typeof OLD_SLABS;
export type Tax = { taxable: number; slab: number; rebate: number; surcharge: number; cess: number; total: number };
/** Income tax of someone living in India, on ordinary income: no capital gains, which have rates of their own. */
export function incomeTax(gross: number, regime: Regime, { deductions = 0, age = "under60" as Age, salaried = true } = {}): Tax {
  const taxable = Math.max(0, gross - (salaried ? STANDARD[regime] : 0) - (regime === "old" ? deductions : 0)), slabs = regime === "new" ? NEW_SLABS : OLD_SLABS[age], limit = REBATE[regime];
  const slab = bySlab(taxable, slabs);
  let rebate = taxable <= limit.upTo ? Math.min(slab, limit.most) : 0;
  // Just over ₹12 lakh in the new regime, the tax is never more than the income above it.
  if (regime === "new" && taxable > limit.upTo) rebate = Math.max(0, slab - (taxable - limit.upTo));
  const due = slab - rebate, steps = SURCHARGE[regime], step = steps.findLastIndex(([over]) => taxable > over);
  let surcharge = 0;
  if (step >= 0) {
    const [over, rate] = steps[step], before = step > 0 ? steps[step - 1][1] : 0, atLine = bySlab(over, slabs);
    // Marginal relief: crossing the line never costs more than what was earned above it.
    surcharge = Math.max(0, Math.min((due * rate) / 100, atLine * (1 + before / 100) + (taxable - over) - due));
  }
  const cess = ((due + surcharge) * CESS) / 100;
  return { taxable, slab, rebate, surcharge, cess, total: due + surcharge + cess };
}
