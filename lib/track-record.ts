// What happened in the month after each price scan, replayed on past prices.
//
// The comparison that matters is with "any stock on the same days", not with zero:
// in a rising market every list looks clever. Limits, all stated on the page:
// today's list of companies is used throughout, weekly samples overlap, and costs
// are ignored. Scans that read company figures have no history here, so no record.
import { PRICE_RULES, type PriceInput } from "./price-rules";

export type ScanRecord = {
  /** Times a stock passed the scan on a sampled day. */
  n: number;
  /** Middle return over the next 21 sessions, in percent. */
  median: number;
  /** Percent of those times the stock did better than the Nifty. */
  beat: number;
  /** A poor and a good outcome: one in ten did worse, one in ten did better. */
  low: number;
  high: number;
};
export type TrackRecord = { from: number; to: number; any: ScanRecord | null; scans: Record<string, ScanRecord> };

type Bucket = { returns: number[]; beat: number };
export type RecordDraft = { any: Bucket; scans: Map<string, Bucket> };

/** Too few cases say more about luck than about the scan. */
export const MIN_CASES = 100;

export const emptyRecord = (): RecordDraft => ({ any: { returns: [], beat: 0 }, scans: new Map() });

export function addToRecord(draft: RecordDraft, c: PriceInput & { stock: number; index: number }) {
  const add = (b: Bucket) => {
    b.returns.push(c.stock);
    if (c.stock > c.index) b.beat++;
  };
  add(draft.any);
  for (const [id, test] of Object.entries(PRICE_RULES)) {
    if (!test(c)) continue;
    let b = draft.scans.get(id);
    if (!b) draft.scans.set(id, (b = { returns: [], beat: 0 }));
    add(b);
  }
}

function summary(b: Bucket): ScanRecord | null {
  const n = b.returns.length;
  if (n < MIN_CASES) return null;
  const sorted = [...b.returns].sort((x, y) => x - y);
  const at = (q: number) => Number(sorted[Math.round(q * (n - 1))].toFixed(1));
  return { n, median: at(0.5), beat: Math.round((b.beat / n) * 100), low: at(0.1), high: at(0.9) };
}

export function finishRecord(draft: RecordDraft, from: number, to: number): TrackRecord {
  const scans: Record<string, ScanRecord> = {};
  for (const [id, b] of draft.scans) {
    const s = summary(b);
    if (s) scans[id] = s;
  }
  return { from, to, any: summary(draft.any), scans };
}

/** One honest sentence. Differences inside five points are treated as no difference. */
export function verdict(r: ScanRecord, any: ScanRecord): string {
  const gap = r.beat - any.beat;
  if (gap >= 5) return `Stocks on this list beat the Nifty more often than a stock picked at random did (${r.beat}% against ${any.beat}%).`;
  if (gap <= -5) return `Stocks on this list beat the Nifty less often than a stock picked at random did (${r.beat}% against ${any.beat}%).`;
  return `This list did no better than picking any stock: ${r.beat}% beat the Nifty, against ${any.beat}% for any stock.`;
}
