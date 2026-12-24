// What the daily files say about volume: which stocks saw far more money change hands than
// usual on any day of the past year, how much of it was kept, and what happened afterwards.
import { MARKET, recordOf, type IndexFile, type Record_ } from "./index-days";
import { deliveryAt, seriesOf, type DeliveryView, type StockDay, type StockDays } from "./stock-days";

/** Money traded, against the average of the 20 sessions before, that counts as unusual. */
export const UNUSUAL = 3;
/** Smaller amounts multiply easily and mean little. ₹1 crore, in lakh. */
export const LEAST = 100;
/** Sessions followed afterwards: about a month. */
export const NEXT = 21;

export type VolumeEvent = { s: string; move: number; times: number; traded: number; share: number; usual: number; kept: number; keptTimes: number; /** Return from that close to the latest one. */ since: number | null };
export type VolumeRecord = { from: string; to: string; any: Record_ | null; by: Record<string, Record_ | null> };
export type VolumeView = {
  days: string[];
  /** Events by day, biggest multiple first. */
  events: Record<string, VolumeEvent[]>;
  record: VolumeRecord;
  /** The latest session for every stock that traded in it. */
  latest: Record<string, DeliveryWeek>;
};

export type DeliveryWeek = DeliveryView & {
  /** Money kept over the last five sessions, against the average five of the 20 sessions before. */
  weekKept: number | null;
  /** Price change over those five sessions, in percent. */
  weekMove: number | null;
};

/** Rules that need delivery. Like lib/price-rules.ts, shared by the scans and by their track record. */
export const DELIVERY_RULES: Record<string, (d: DeliveryWeek) => boolean> = {
  "bought-to-keep": (d) => d.move >= 2 && d.keptTimes >= 2 && d.share >= d.usualShare && d.kept >= LEAST,
  "quiet-buying": (d) => (d.weekKept ?? 0) >= 1.8 && Math.abs(d.weekMove ?? 99) <= 3 && d.kept >= LEAST / 2,
  "sold-in-earnest": (d) => d.move <= -3 && d.keptTimes >= 2 && d.share >= d.usualShare && d.kept >= LEAST,
};

export function weekAt(s: StockDay[], end = s.length - 1): DeliveryWeek | null {
  const d = deliveryAt(s, end);
  if (!d) return null;
  const kept = (from: number, to: number) => { let sum = 0, n = 0; for (let i = from; i < to; i++) { const x = s[i]; if (x?.traded != null && x.delivery != null) { sum += (x.traded * x.delivery) / 100; n++; } } return n >= (to - from) * 0.75 ? sum / n : null; };
  const now = end >= 25 ? kept(end - 4, end + 1) : null, before = end >= 25 ? kept(end - 24, end - 4) : null;
  const from = s[end - 5]?.close;
  return { ...d, weekKept: now !== null && before ? now / before : null, weekMove: from && s[end].close ? (s[end].close! / from - 1) * 100 : null };
}

/** The four kinds of unusual day compared on the volume page. */
export const KINDS = [
  { id: "up-kept", label: "Price up, more kept than usual" },
  { id: "up-traded", label: "Price up, less kept than usual" },
  { id: "down-kept", label: "Price down, more kept than usual" },
  { id: "down-traded", label: "Price down, less kept than usual" },
] as const;
const kindOf = (e: { move: number; share: number; usual: number }) => `${e.move >= 0 ? "up" : "down"}-${e.share >= e.usual ? "kept" : "traded"}`;

export type DeliveryRecord = { from: string; to: string; any: Record_ | null; by: Record<string, Record_ | null> };

export function volumeView(file: StockDays, index: IndexFile): VolumeView & { rules: DeliveryRecord } {
  const market = new Map(index.days.map((d, i) => [d, index.rows[MARKET]?.d[i] ?? null]));
  const events: Record<string, VolumeEvent[]> = Object.fromEntries(file.days.map((d) => [d, []]));
  const latest: VolumeView["latest"] = {};
  const any: number[] = [];
  const by: Record<string, number[]> = {}, rules: Record<string, number[]> = {};
  const last = file.days.length - 1;
  /** Return over the next month less the market's, in points. */
  const later = (s: StockDay[], i: number): number | null => {
    const a = s[i].close, b = s[i + NEXT]?.close, ma = market.get(file.days[i]), mb = market.get(file.days[i + NEXT] ?? "");
    return a && b && ma && mb ? (b / a - mb / ma) * 100 : null;
  };
  for (const symbol of Object.keys(file.rows)) {
    const s = seriesOf(file, symbol);
    const end = s[last]?.close;
    for (let i = 20; i <= last; i++) {
      const d = weekAt(s, i);
      // A company splitting off a business reprices overnight by more than any market move.
      if (!d || d.move < -40) continue;
      if (i === last) latest[symbol] = d;
      const next = i + NEXT <= last ? later(s, i) : null;
      if (next !== null && i % 5 === 0) any.push(next);
      if (next !== null) for (const [id, rule] of Object.entries(DELIVERY_RULES)) if (rule(d)) (rules[id] ??= []).push(next);
      if (d.tradedTimes < UNUSUAL || (s[i].traded ?? 0) < LEAST) continue;
      const e: VolumeEvent = { s: symbol, move: d.move, times: d.tradedTimes, traded: s[i].traded!, share: d.share, usual: d.usualShare, kept: d.kept, keptTimes: d.keptTimes, since: i < last && end && s[i].close ? (end / s[i].close! - 1) * 100 : null };
      events[file.days[i]].push(e);
      if (next !== null) (by[kindOf(e)] ??= []).push(next);
    }
  }
  for (const list of Object.values(events)) list.sort((a, b) => b.times - a.times);
  const summed = (x: Record<string, number[]>) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, recordOf(v)]));
  const span = { from: file.days[20] ?? "", to: file.days[Math.max(0, last - NEXT)] ?? "" };
  const anyRecord = recordOf(any);
  return { days: file.days, events, latest, record: { ...span, any: anyRecord, by: summed(by) }, rules: { ...span, any: anyRecord, by: summed(rules) } };
}
