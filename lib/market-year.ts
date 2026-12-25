// The market's year with every company in it: where each stood, week by week, against the
// price it began at. One character per company per week, so the whole year is a small file.
import type { IndexFile } from "./index-days";
import { oncePer } from "./market-days";
import { write } from "./market-year-scale";
import { NSE_SYMBOLS } from "./nse-symbols";
import { seriesOf, sincePartingOf, type StockDays } from "./stock-days";

export type MarketYear = {
  /** The last session of each week, oldest first. The first is where everyone starts. */
  weeks: string[];
  /** Most traded first. */
  rows: { s: string; /** One letter a week. */ c: string; /** Percent change over the whole year. */ r: number }[];
  /** The Nifty 50 over the same weeks, percent. */
  nifty: number[];
};

const yearOf = oncePer((file: StockDays): Omit<MarketYear, "nifty"> | null => {
  const n = file.days.length;
  if (n < 60) return null;
  const at: number[] = [];
  for (let i = n - 1; i >= 0; i -= 5) at.unshift(i);
  const rows: (MarketYear["rows"][number] & { busy: number })[] = [];
  for (const { symbol } of NSE_SYMBOLS) {
    const s = seriesOf(file, symbol), first = s[at[0]]?.close;
    // Listed during the year, no longer trading, or split off part of itself: no single price to compare with.
    if (!first || s.slice(-10).every((d) => d.close === null) || sincePartingOf(s)) continue;
    let last = first;
    const line = at.map((i) => { last = s[i].close ?? last; return (last / first - 1) * 100; });
    rows.push({ s: symbol, c: line.map(write).join(""), r: Math.round(line.at(-1)! * 10) / 10, busy: s.slice(-60).reduce((a, d) => a + (d.traded ?? 0), 0) });
  }
  rows.sort((a, b) => b.busy - a.busy);
  return rows.length < 100 ? null : { weeks: at.map((i) => file.days[i]), rows: rows.map(({ busy: _, ...r }) => r) };
});
/** `index`: the index file, for the Nifty 50 beside the companies. */
export function marketYear(file: StockDays, index: IndexFile): MarketYear | null {
  const year = yearOf(file), closes = index.rows["nifty-50"]?.d ?? [];
  if (!year) return null;
  let last: number | null = null;
  const nifty = year.weeks.map((w) => (last = closes[index.days.indexOf(w)] ?? last)), first = nifty[0];
  return { ...year, nifty: first ? nifty.map((v) => Math.round(((v ?? first) / first - 1) * 1000) / 10) : [] };
}
