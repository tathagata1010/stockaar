// The readings behind /flows, /futures and the futures card on a stock page.
import { betRecord, moveOf, MOVES, placed, riseOf, type FuturesFile, type Placed } from "./futures";
import type { IndexFile } from "./index-days";

/** Foreign funds' bets have mostly leaned towards a fall, so a band is judged against their own past, not against half. */
export const BANDS: { id: string; name: string; from: number; to: number }[] = [
  { id: "low", name: "Under 30 on a rise", from: 0, to: 30 },
  { id: "lean", name: "30 to 50", from: 30, to: 50 },
  { id: "up", name: "50 to 65", from: 50, to: 65 },
  { id: "high", name: "65 or more", from: 65, to: 101 },
];

export function betsView(file: FuturesFile, index: IndexFile) {
  const { people } = file, close = new Map(index.days.map((d, i) => [d, index.rows["nifty-50"].d[i]])), weekly = new Map(index.weeks.map((d, i) => [d, index.rows["nifty-50"].w[i]]));
  const nifty = people.days.map((d) => close.get(d) ?? null), rise = Object.fromEntries(Object.entries(people.d).map(([w, list]) => [w, list.map((s) => Math.round(riseOf(s) * 10) / 10)])) as Record<keyof typeof people.d, number[]>;
  const byWeek = people.weeks.map((d) => weekly.get(d) ?? null), fii = people.w.fii;
  const now = Math.round(riseOf(people.d.fii.at(-1)!)), others = Math.round(riseOf(people.d.client.at(-1)!));
  const lower = Math.round((fii.filter((v) => v < now).length / fii.length) * 100);
  const record = BANDS.map((b) => ({ ...b, now: now >= b.from && now < b.to, ...betRecord(fii, byWeek, [b.from, b.to]) }));
  return { day: people.days.at(-1)!, tug: { days: people.days, rise, nifty }, now, others, lower, record, any: record[0].any, from: people.weeks[0] };
}
/** "Foreign funds and everyone else disagree", when they do. */
export function betsSay(now: number, others: number): string {
  const lean = (v: number) => (v >= 55 ? "rise" : v <= 45 ? "fall" : null), a = lean(now), b = lean(others);
  if (a && b && a !== b) return `Foreign funds have ${Math.max(now, 100 - now)} of every 100 index bets on a ${a}. Everyone else has ${Math.max(others, 100 - others)} on a ${b}.`;
  if (a && a === b) return `Foreign funds and everyone else are both betting on a ${a}: ${Math.max(now, 100 - now)} and ${Math.max(others, 100 - others)} of every 100 index bets.`;
  return `Foreign funds have ${now} of every 100 index bets on a rise, and everyone else ${others}.`;
}

export const SPANS = [{ id: "day", label: "1 day", back: 1 }, { id: "week", label: "1 week", back: 5 }, { id: "month", label: "1 month", back: 21 }];
export const spansOf = (file: FuturesFile) => SPANS.filter((s) => file.days.length > s.back).map((s) => ({ id: s.id, label: s.label, since: file.days.at(-1 - s.back)!, rows: placed(file, s.back) }));
/** The largest changes in open contracts first, among those whose price moved at least a little. */
export const strongest = (rows: Placed[], move: Placed["move"]) => rows.filter((r) => r.move === move).sort((a, b) => Math.abs(b.o) * Math.min(4, Math.abs(b.p)) - Math.abs(a.o) * Math.min(4, Math.abs(a.p)));

export type StockFutures = { day: string; week: Placed | null; name: string; says: string; range: { lo: number; hi: number; now: number; end: string } | null };
export function futuresOf(file: FuturesFile, symbol: string): StockFutures | null {
  const oi = file.oi[symbol], px = file.px[symbol], now = px?.at(-1);
  if (!oi || !now || !oi.at(-1)) return null;
  const at = file.days.length - 1, week = placed({ ...file, oi: { [symbol]: oi }, px: { [symbol]: px } }, Math.min(5, at))[0] ?? null, m = week && MOVES.find((x) => x.id === moveOf(week.p, week.o))!, r = file.ranges[symbol];
  const pct = (v: number) => `${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
  const quiet = !week || (Math.abs(week.p) < 1 && Math.abs(week.o) < 3);
  return {
    day: file.days.at(-1)!, week, name: quiet ? "Little change" : m!.name,
    says: !week ? "Futures on this stock are new." : `Over a week the price ${week.p >= 0 ? "rose" : "fell"} ${pct(week.p)} and open contracts ${week.o >= 0 ? "rose" : "fell"} ${pct(week.o)}. ${quiet ? "Neither moved much." : `${m!.means.split(": ")[1][0].toUpperCase()}${m!.means.split(": ")[1].slice(1)}.`}`,
    range: r && r.lo < r.hi ? { lo: r.lo, hi: r.hi, now, end: r.e } : null,
  };
}
