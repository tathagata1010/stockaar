// Two years of daily prices for every covered stock, reduced to what the app needs:
// today's figures, a small chart, a year of market history, and what happened after
// each price scan in the past. Full histories are never cached.
import { cache } from "react";
import { addToRecord, emptyRecord, finishRecord, type RecordDraft, type TrackRecord } from "./track-record";
import { candlesAt, type Candle, type CandleId } from "./candles";
import { getIndexFile } from "./market-days";
import { NSE_SYMBOLS } from "./nse-symbols";
import { sinceLastClose } from "./constants";
import { computeRSI } from "./rsi";
import { PRICE_RULES } from "./price-rules";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { computeSMA } from "./technicals";
import { yahooFetch } from "./yahoo/client";

export type Stage = "rising" | "weakening" | "recovering" | "falling";

export type Technical = {
  r1w: number | null;
  r1m: number | null;
  r3m: number | null;
  r6m: number | null;
  r1y: number | null;
  rsi: number | null;
  sma50: number | null;
  sma200: number | null;
  close: number;
  /** Sessions since the 50-day average crossed the 200-day. Positive = above, negative = below. */
  crossAge: number | null;
  gapFromHigh: number;
  gapFromLow: number;
  sessionsSinceHigh: number;
  /** Latest volume against its previous 20-session average. */
  volRatio: number | null;
  /** 10-session average volume against the 50-session average. */
  volTrend: number | null;
  range30: number | null;
  breakout: boolean;
  /** Candle shapes completed in the latest session. */
  candles: CandleId[];
  stage: Stage | null;
};

export type StockTechnical = Technical & {
  /** 1 to 99: share of covered stocks this one has outrun, recent months weighing most. */
  strength: number | null;
  /** The same rating 21 sessions ago. */
  strengthBefore: number | null;
  /** About 40 closes over the past year, for small charts. */
  spark: number[];
};

/** One point of market history, taken every fifth session. */
export type BreadthPoint = { t: number; nifty: number; n: number; above50: number; above200: number; highs: number; lows: number; up4: number; down4: number };

export type TechnicalSnapshot = {
  builtAt: number;
  asOf: number;
  nifty: { r1w: number | null; r1m: number | null; r3m: number | null; r6m: number | null; r1y: number | null };
  rows: Record<string, StockTechnical>;
  history: BreadthPoint[];
  record: TrackRecord;
  weekAgo: Record<string, string[]>;
};

const KEY = "technicals:v4";
const SOFT_TTL_MS = 60 * 60_000;
const HARD_TTL_SEC = 72 * 60 * 60;
const CONCURRENCY = 10;
const BUILD_BUDGET_MS = 240_000;
const COLD_WAIT_MS = 8_000;
/** Sessions in a year: the window every one-year figure looks back over. */
const YEAR = 252;
const STEP = 5;

type Series = { days: string[]; times: number[]; closes: number[]; volumes: number[]; candles: Candle[] };

const dayKey = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);

async function fetchSeries(yahooSymbol: string): Promise<Series | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=2y`;
  try {
    const res = await yahooFetch(url, { withAuth: false });
    if (!res?.ok) return null;
    const r = (await res.json())?.chart?.result?.[0];
    const ts: number[] = r?.timestamp ?? [];
    const q = r?.indicators?.quote?.[0] ?? {};
    const out: Series = { days: [], times: [], closes: [], volumes: [], candles: [] };
    ts.forEach((t, i) => {
      if (typeof q.close?.[i] !== "number" || q.close[i] <= 0) return;
      out.days.push(dayKey(t * 1000));
      out.times.push(t * 1000);
      out.closes.push(q.close[i]);
      out.volumes.push(q.volume?.[i] ?? 0);
      out.candles.push({ o: q.open?.[i] ?? 0, h: q.high?.[i] ?? 0, l: q.low?.[i] ?? 0, c: q.close[i] });
    });
    return out.closes.length ? out : null;
  } catch {
    return null;
  }
}

/** Yahoo leaves the odd session out of the Nifty's history. NSE's own file fills those in, so a week is always five sessions. */
async function niftySeries(): Promise<Series | null> {
  const s = await fetchSeries("^NSEI");
  if (!s) return null;
  const file = await getIndexFile(), closes = file.rows["nifty-50"]?.d ?? [];
  return fillDays(s, file.days.flatMap((day, i) => (closes[i] ? [{ day, close: closes[i]! }] : [])));
}
export function fillDays(s: Series, known: { day: string; close: number }[]): Series {
  const held = new Set(s.days), first = s.days[0], last = s.days.at(-1)!;
  const missing = known.filter((k) => k.day > first && k.day < last && !held.has(k.day));
  if (!missing.length) return s;
  const all = [
    ...s.days.map((day, i) => ({ day, time: s.times[i], close: s.closes[i], volume: s.volumes[i], candle: s.candles[i] })),
    ...missing.map((k) => ({ day: k.day, time: Date.parse(k.day) + 3.75 * 3_600_000, close: k.close, volume: 0, candle: { o: 0, h: 0, l: 0, c: k.close } })),
  ].sort((a, b) => a.day.localeCompare(b.day));
  return { days: all.map((x) => x.day), times: all.map((x) => x.time), closes: all.map((x) => x.close), volumes: all.map((x) => x.volume), candles: all.map((x) => x.candle) };
}

/** A one-day drop of 40% is an unadjusted split or bonus, not a fall. Keep only the prices after it. */
export function afterLastSplit(s: Series): Series {
  let from = 0;
  for (let i = 1; i < s.closes.length; i++) if (s.closes[i] < s.closes[i - 1] * 0.6) from = i;
  return from === 0 ? s : { days: s.days.slice(from), times: s.times.slice(from), closes: s.closes.slice(from), volumes: s.volumes.slice(from), candles: s.candles.slice(from) };
}

const avg = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;

export function trailingReturn(closes: number[], sessions: number, end = closes.length - 1): number | null {
  const from = closes[end - sessions];
  return from ? (closes[end] / from - 1) * 100 : null;
}

/** Every figure as it stood at the end of the given prices. Pass at most a year of them. */
export function summarise(closes: number[], volumes: number[], candles: Candle[] = []): Technical | null {
  const n = closes.length;
  if (n < 30) return null;
  const close = closes[n - 1];
  const high = Math.max(...closes);
  const low = Math.min(...closes);
  const s50 = computeSMA(closes, 50);
  const s200 = computeSMA(closes, 200);
  const sma50 = s50[n - 1];
  const sma200 = s200[n - 1];

  let crossAge: number | null = null;
  const above = (i: number) => (s50[i] != null && s200[i] != null ? s50[i]! > s200[i]! : null);
  const now = above(n - 1);
  if (now !== null) {
    for (let i = n - 2; i >= 0 && above(i) !== null; i--) {
      if (above(i) !== now) {
        crossAge = (n - 1 - i) * (now ? 1 : -1);
        break;
      }
    }
  }

  const base = n >= 127 ? Math.max(...closes.slice(n - 127, n - 5)) : null;
  const last30 = closes.slice(-30);
  const volBase = n > 21 ? avg(volumes.slice(n - 21, n - 1)) : 0;
  const vol50 = n >= 50 ? avg(volumes.slice(-50)) : 0;

  return {
    r1w: trailingReturn(closes, 5),
    r1m: trailingReturn(closes, 21),
    r3m: trailingReturn(closes, 63),
    r6m: trailingReturn(closes, 126),
    r1y: n >= 240 ? (close / closes[0] - 1) * 100 : null,
    rsi: computeRSI(closes),
    sma50,
    sma200,
    close,
    crossAge,
    gapFromHigh: (1 - close / high) * 100,
    gapFromLow: (close / low - 1) * 100,
    sessionsSinceHigh: n - 1 - closes.lastIndexOf(high),
    volRatio: volBase > 0 ? volumes[n - 1] / volBase : null,
    volTrend: vol50 > 0 ? avg(volumes.slice(-10)) / vol50 : null,
    range30: (Math.max(...last30) / Math.min(...last30) - 1) * 100,
    breakout: base !== null && close > base && closes[n - 6] <= base,
    candles: candlesAt(candles),
    stage:
      sma50 === null || sma200 === null ? null
      : sma50 > sma200 ? (close >= sma50 ? "rising" : "weakening")
      : close >= sma50 ? "recovering" : "falling",
  };
}

/** Weighted return used for the strength rating. Needs at least three months of prices. */
export function strengthScore(closes: number[], end: number): number | null {
  const r3 = trailingReturn(closes, 63, end);
  if (r3 === null) return null;
  const r6 = trailingReturn(closes, 126, end) ?? r3;
  const r12 = trailingReturn(closes, YEAR - 1, end) ?? r6;
  return 0.4 * r3 + 0.3 * r6 + 0.3 * r12;
}

/** Maps each score to its 1 to 99 rank among all scores. */
export function rate(scores: Map<string, number>): Map<string, number> {
  const sorted = [...scores].sort((a, b) => a[1] - b[1]);
  const top = Math.max(1, sorted.length - 1);
  return new Map(sorted.map(([s], i) => [s, 1 + Math.round((i / top) * 98)]));
}

/** Evenly spaced closes ending on the latest one, rounded to keep the snapshot small. */
export function sparkline(closes: number[], points = 40): number[] {
  const year = closes.slice(-YEAR);
  const n = Math.min(points, year.length);
  return Array.from({ length: n }, (_, i) => {
    const v = year[Math.round((i / Math.max(1, n - 1)) * (year.length - 1))];
    return Number(v.toPrecision(4));
  });
}

async function build(): Promise<TechnicalSnapshot | null> {
  const deadline = Date.now() + BUILD_BUDGET_MS;
  const index = await niftySeries();
  if (!index) return null;
  const last = index.closes.length - 1;

  // Sample dates, oldest first, ending on the latest session.
  const sampleAt: number[] = [];
  for (let i = last; i >= YEAR - 1; i -= STEP) sampleAt.unshift(i);
  const history: BreadthPoint[] = sampleAt.map((i) => ({ t: index.times[i], nifty: index.closes[i], n: 0, above50: 0, above200: 0, highs: 0, lows: 0, up4: 0, down4: 0 }));
  const niftyThen = sampleAt.map((i) => ({ r1w: trailingReturn(index.closes, 5, i), r1m: trailingReturn(index.closes, 21, i), r3m: trailingReturn(index.closes, 63, i), r6m: trailingReturn(index.closes, 126, i), r1y: trailingReturn(index.closes, YEAR - 1, i) }));

  const rows: Record<string, StockTechnical> = {};
  const now = new Map<string, number>();
  const before = new Map<string, number>();
  const record: RecordDraft = emptyRecord();
  let asOf = 0;
  /** Who passed each price rule five sessions ago, so a list can say what is new on it. */
  const weekAgo: Record<string, string[]> = Object.fromEntries(Object.keys(PRICE_RULES).map((id) => [id, []]));

  const queue = [...NSE_SYMBOLS];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let e = queue.shift(); e && Date.now() < deadline; e = queue.shift()) {
        const raw = await fetchSeries(`${e.symbol}${e.exchange === "BSE" ? ".BO" : ".NS"}`);
        if (!raw) continue;
        const s = afterLastSplit(raw);
        const end = s.closes.length - 1;
        const t = summarise(s.closes.slice(-YEAR), s.volumes.slice(-YEAR), s.candles.slice(-9));
        if (!t) continue;
        rows[e.symbol] = { ...t, strength: null, strengthBefore: null, spark: sparkline(s.closes) };
        asOf = Math.max(asOf, s.times[end]);
        const a = strengthScore(s.closes, end);
        const b = end > 21 ? strengthScore(s.closes, end - 21) : null;
        if (a !== null) now.set(e.symbol, a);
        if (b !== null) before.set(e.symbol, b);

        // Replay the past year a week at a time.
        const at = new Map(s.days.map((d, i) => [d, i]));
        sampleAt.forEach((ni, k) => {
          const i = at.get(index.days[ni]);
          if (i === undefined || i < 60) return;
          const from = Math.max(0, i - YEAR + 1);
          const then = k === sampleAt.length - 1 ? t : summarise(s.closes.slice(from, i + 1), s.volumes.slice(from, i + 1), s.candles.slice(Math.max(0, i - 8), i + 1));
          if (!then) return;
          const h = history[k];
          const day = (s.closes[i] / s.closes[i - 1] - 1) * 100;
          h.n++;
          if (then.sma50 !== null && then.close > then.sma50) h.above50++;
          if (then.sma200 !== null && then.close > then.sma200) h.above200++;
          if (i - from >= 200 && then.sessionsSinceHigh === 0) h.highs++;
          if (i - from >= 200 && then.gapFromLow === 0) h.lows++;
          if (day >= 4) h.up4++;
          if (day <= -4) h.down4++;
          if (k === sampleAt.length - 2) {
            for (const [id, rule] of Object.entries(PRICE_RULES)) if (rule({ t: then, nifty: niftyThen[k], day })) weekAgo[id].push(e.symbol);
          }
          const later = at.get(index.days[ni + 21]);
          if (later !== undefined) {
            addToRecord(record, { t: then, nifty: niftyThen[k], day, stock: (s.closes[later] / s.closes[i] - 1) * 100, index: (index.closes[ni + 21] / index.closes[ni] - 1) * 100 });
          }
        });
      }
    }),
  );
  // Never replace a good snapshot with the remains of an outage.
  if (Object.keys(rows).length < NSE_SYMBOLS.length / 2) return null;

  const ratedNow = rate(now);
  const ratedBefore = rate(before);
  for (const [s, r] of Object.entries(rows)) {
    r.strength = ratedNow.get(s) ?? null;
    r.strengthBefore = ratedBefore.get(s) ?? null;
  }
  const snapshot: TechnicalSnapshot = {
    builtAt: Date.now(),
    asOf,
    nifty: {
      r1w: trailingReturn(index.closes, 5),
      r1m: trailingReturn(index.closes, 21),
      r3m: trailingReturn(index.closes, 63),
      r6m: trailingReturn(index.closes, 126),
      r1y: trailingReturn(index.closes, YEAR - 1),
    },
    rows,
    history,
    weekAgo,
    record: finishRecord(record, index.times[sampleAt[0]], index.times[Math.max(0, last - 21)]),
  };
  await saveSnapshot(KEY, snapshot, HARD_TTL_SEC);
  return snapshot;
}

const shared = globalThis as typeof globalThis & { __stockaarTechnicals?: Promise<TechnicalSnapshot | null> | null };
export function warmTechnicals(): Promise<TechnicalSnapshot | null> {
  return (shared.__stockaarTechnicals ??= build().finally(() => { shared.__stockaarTechnicals = null; }));
}

/** Null means the first build is still running; callers show a "preparing" state. */
export const getTechnicals = cache(async (): Promise<TechnicalSnapshot | null> => {
  const cached = await loadSnapshot<TechnicalSnapshot>(KEY);
  if (cached) {
    if (Date.now() - cached.builtAt > SOFT_TTL_MS && !sinceLastClose(cached.builtAt)) warmTechnicals().catch(() => {});
    return cached;
  }
  return Promise.race([
    warmTechnicals().catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), COLD_WAIT_MS)),
  ]);
});
