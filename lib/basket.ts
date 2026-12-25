// Equal money in a few companies a year ago, week by week, beside the Nifty 50.
import type { IndexFile } from "./index-days";
import { SYMBOL_META_BY_SYMBOL } from "./nse-symbols";
import { seriesOf, sincePartingOf, type StockDays } from "./stock-days";

export const MONEY = 100_000, MOST = 10;
export type Basket = {
  weeks: string[];
  /** What one rupee in each became, week by week. */
  rows: { s: string; n: string; v: number[] }[];
  nifty: number[];
  /** Asked for, but with no price a year ago, or changed by a split of the business since. */
  left: { s: string; n: string }[];
};
export function basketOf(file: StockDays, index: IndexFile, symbols: string[]): Basket {
  const at: number[] = [];
  for (let i = file.days.length - 1; i >= 0; i -= 5) at.unshift(i);
  const line = (closes: (number | null)[]): number[] | null => { const first = closes[at[0]]; if (!first) return null; let last = first; return at.map((i) => { last = closes[i] ?? last; return Math.round((last / first) * 10_000) / 10_000; }); };
  const rows: Basket["rows"] = [], left: Basket["left"] = [], close = new Map(index.days.map((d, i) => [d, index.rows["nifty-50"]?.d[i] ?? null]));
  for (const s of symbols.slice(0, MOST)) {
    const series = seriesOf(file, s), n = SYMBOL_META_BY_SYMBOL[s]?.name ?? s, v = sincePartingOf(series) ? null : line(series.map((d) => d.close));
    if (v) rows.push({ s, n, v }); else left.push({ s, n });
  }
  return { weeks: at.map((i) => file.days[i]), rows, nifty: line(file.days.map((d) => close.get(d) ?? null)) ?? [], left };
}
/** Worth of the whole basket each week, from equal money in each. */
export const worthOf = (b: Basket): number[] => b.weeks.map((_, k) => (b.rows.reduce((a, r) => a + r.v[k], 0) / Math.max(1, b.rows.length)) * MONEY);
export function basketSays(b: Basket): string {
  const end = worthOf(b).at(-1)!, nifty = (b.nifty.at(-1) ?? 1) * MONEY, gap = end - nifty, up = b.rows.filter((r) => r.v.at(-1)! > (b.nifty.at(-1) ?? 1)).length;
  const best = b.rows.reduce((a, r) => (r.v.at(-1)! > a.v.at(-1)! ? r : a)), without = b.rows.length > 1 ? ((end / MONEY) * b.rows.length - best.v.at(-1)!) / (b.rows.length - 1) * MONEY : null;
  const verdict = Math.abs(gap) < MONEY * 0.01 ? "It did about as well as the Nifty 50." : `${gap > 0 ? "It beat" : "It fell behind"} the Nifty 50 by ₹${Math.round(Math.abs(gap)).toLocaleString("en-IN")}.`;
  // One company often makes the whole difference, which is worth knowing.
  const alone = without !== null && gap > MONEY * 0.01 && without <= nifty ? ` Without ${best.n} it would not have.` : ` ${up} of ${b.rows.length} did better than the index.`;
  return verdict + alone;
}
