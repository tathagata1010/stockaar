import { isMarketOpen, sinceLastClose } from "./constants";
import { redis } from "./redis";
import { yahooFetch } from "./yahoo/client";
import { soon } from "./utils";
import { cache } from "react";

export type IndexQuote = {
  name: string;
  yahooSymbol: string;
  lastPrice: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  previousClose: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  updatedAt: number;
  /** True once this is known to be the closing figure, with the closing trades in it. */
  closed?: boolean;
};

export const INDICES = [
  { name: "Nifty 50", yahooSymbol: "^NSEI", slug: "nifty-50" },
  { name: "Sensex", yahooSymbol: "^BSESN", slug: "sensex" },
  { name: "Bank Nifty", yahooSymbol: "^NSEBANK", slug: "bank-nifty" },
] as const;

export type IndexSlug = (typeof INDICES)[number]["slug"];

export function findIndexBySlug(slug: string) {
  return INDICES.find((i) => i.slug === slug) ?? null;
}

const INDEX_TTL = 3600;
/** A closing figure lasts from one afternoon to the next morning. */
const KEEP_CLOSED = 20 * 3600;
// Yahoo indices are ~15 min delayed; there's no value in refreshing more than
// once every 10–15 minutes. A tight SWR window causes every ticker poll (every
// 30–60s per open tab) to trigger a background Yahoo fetch + Upstash write,
// burning quota for no visible freshness gain.
const INDEX_SOFT_TTL_MS = 15 * 60_000;
/** Longer than this and the page goes out without the figure. */
const WAIT_MS = 6_000;
/** One request serves everyone, so one that gets stuck must be let go. */
const LIMIT_MS = 20_000;

type IndexEnvelope = { quote: IndexQuote; builtAt: number };
const indexInflight = new Map<string, Promise<IndexQuote | null>>();
// v3: closing figures are marked as such. Older copies of this code (a marketing run from an old branch, a preview
// site) share the store and know no such mark, so they must not write here. Raise the number when the meaning changes.
const indexKey = (yahooSymbol: string) => `index:v3:${yahooSymbol}`;

/**
 * The day's change is taken as Yahoo states it. Its "previous close" cannot be used: when
 * Yahoo misses a session it returns the close before that one, and a two-day move then
 * shows as today's.
 */
export function readIndexQuote(name: string, yahooSymbol: string, r: Record<string, unknown>, now = Date.now()): IndexQuote | null {
  const n = (k: string) => (typeof r[k] === "number" && Number.isFinite(r[k]) ? (r[k] as number) : null);
  const lastPrice = n("regularMarketPrice"), change = n("regularMarketChange");
  if (!lastPrice || lastPrice <= 0 || change === null) return null;
  const previousClose = lastPrice - change;
  return {
    name, yahooSymbol, lastPrice, change, previousClose,
    changePct: previousClose > 0 ? (change / previousClose) * 100 : 0,
    dayHigh: n("regularMarketDayHigh") ?? lastPrice, dayLow: n("regularMarketDayLow") ?? lastPrice,
    fiftyTwoWeekHigh: n("fiftyTwoWeekHigh") ?? lastPrice, fiftyTwoWeekLow: n("fiftyTwoWeekLow") ?? lastPrice,
    updatedAt: now,
  };
}

/** A few minutes of trading: when they began, in minutes after midnight in India, and the last price in them. */
type Bar = { at: number; p: number };
const CLOSE_AT = 15 * 60 + 30;
/**
 * The level an index closed at, or null when only the price before the closing trades is there. After the close the
 * source goes back and forth between the two, with the same time on both and in the 15:30 bar as well (Sensex,
 * 29 December 2026: 82,181.98 and 81,906.22). The bars before 15:30 never change, so a figure equal to the last of
 * them is the early one.
 */
export function closingLevel(price: number, bars: Bar[]): number | null {
  const before = bars.filter((b) => b.at < CLOSE_AT).at(-1), last = bars.filter((b) => b.at >= CLOSE_AT).at(-1);
  if (!before) return null;
  const early = (p: number) => Math.abs(p / before.p - 1) < 1e-6;
  return !early(price) ? price : last && !early(last.p) ? Math.round(last.p * 100) / 100 : null;
}
/** The same day asked for in different ways: each is answered from another copy, and one of them has the closing trades. */
const WAYS = [["query1", "5m"], ["query2", "1m"], ["query1", "2m"], ["query2", "5m"], ["query1", "1m"], ["query2", "2m"]];
async function getBars(yahooSymbol: string, [host, interval]: string[]): Promise<Bar[]> {
  const res = await yahooFetch(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${interval}&range=1d`, { withAuth: false }).catch(() => null);
  const r = res?.ok ? (await res.json().catch(() => null))?.chart?.result?.[0] : null, close: (number | null)[] = r?.indicators?.quote?.[0]?.close ?? [];
  return ((r?.timestamp ?? []) as number[]).flatMap((t, i) => (typeof close[i] === "number" ? [{ at: Math.floor(((t + 19_800) % 86_400) / 60), p: close[i]! }] : []));
}
/** After the close, the figure that belongs to it. Left as it was, and not marked as closed, when nobody has it yet. */
async function atClose(q: IndexQuote): Promise<IndexQuote> {
  for (const way of WAYS) {
    const level = closingLevel(q.lastPrice, await getBars(q.yahooSymbol, way).catch(() => []));
    if (level === null) continue;
    const change = level - q.previousClose;
    return { ...q, lastPrice: level, change, changePct: q.previousClose > 0 ? (change / q.previousClose) * 100 : 0, dayHigh: Math.max(q.dayHigh, level), dayLow: Math.min(q.dayLow, level), closed: true };
  }
  return q;
}
/** The closing trades take a while to be counted and arrive a quarter of an hour late, so a closing figure is kept only from half past four. */
export const isSettled = (at: number, now = Date.now()) => sinceLastClose(at - 40 * 60_000, now);
/** Once every index has its closing figure, that is what everybody gets until the market opens. */
const settled = (e: IndexEnvelope | null): e is IndexEnvelope => !!e?.quote?.closed && isSettled(e.builtAt);

/** Later in the evening the source has only the early price. A closing figure seen since the close stands against that. */
export const bestOf = (now: IndexQuote, kept: IndexEnvelope | null | undefined, at = Date.now()): IndexQuote =>
  !now.closed && kept?.quote?.closed && kept.quote.yahooSymbol === now.yahooSymbol && sinceLastClose(kept.builtAt, at) ? kept.quote : now;

let allIndices: Promise<IndexQuote[]> | null = null;
/** One request covers every index, so asking for one refreshes them all. */
async function fetchIndices(save = true): Promise<IndexQuote[]> {
  const shut = !isMarketOpen();
  let kept: (IndexEnvelope | null)[] = [];
  if (shut) {
    kept = await Promise.all(INDICES.map((i) => redis.get<IndexEnvelope>(indexKey(i.yahooSymbol)).catch(() => null)));
    if (kept.every(settled)) return kept.map((e) => e!.quote);
  }
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(INDICES.map((i) => i.yahooSymbol).join(","))}`).catch(() => null);
  if (!res?.ok) return [];
  const rows = ((await res.json().catch(() => null))?.quoteResponse?.result ?? []) as Record<string, unknown>[];
  let quotes = INDICES.flatMap((i) => { const r = rows.find((x) => x.symbol === i.yahooSymbol); const q = r && readIndexQuote(i.name, i.yahooSymbol, r); return q ? [q] : []; });
  if (shut) quotes = (await Promise.all(quotes.map(atClose))).map((q) => bestOf(q, kept.find((e) => e?.quote?.yahooSymbol === q.yahooSymbol)));
  if (save || (quotes.length && quotes.every((q) => q.closed))) await Promise.all(quotes.map((quote) => redis.set(indexKey(quote.yahooSymbol), { quote, builtAt: Date.now() } satisfies IndexEnvelope, { ex: quote.closed ? KEEP_CLOSED : INDEX_TTL }).catch(() => {})));
  return quotes;
}
/** Straight from the source while the market is open, and stored only once it is the closing figure: for lib/pulse.ts, which is itself the stored copy. */
export const getFreshIndices = () => fetchIndices(false);
async function fetchIndex(yahooSymbol: string): Promise<IndexQuote | null> {
  allIndices ??= soon(fetchIndices(), LIMIT_MS).then((all) => all ?? []).finally(() => { allIndices = null; });
  return (await allIndices).find((q) => q.yahooSymbol === yahooSymbol) ?? null;
}

export async function getIndex(name: string, yahooSymbol: string): Promise<IndexQuote | null> {
  const key = indexKey(yahooSymbol);
  const cached = await redis.get<IndexEnvelope | IndexQuote>(key).catch(() => null);
  // Back-compat: old plain IndexQuote entries get treated as cold envelopes once.
  const envelope: IndexEnvelope | null =
    cached && typeof cached === "object" && "quote" in cached ? cached
    : cached && typeof cached === "object" && "lastPrice" in cached
      ? { quote: cached as IndexQuote, builtAt: (cached as IndexQuote).updatedAt ?? 0 }
      : null;
  if (envelope) {
    if (Date.now() - envelope.builtAt > INDEX_SOFT_TTL_MS && !settled(envelope)) {
      if (!indexInflight.has(key)) {
        const p = fetchIndex(yahooSymbol).finally(() => indexInflight.delete(key));
        indexInflight.set(key, p);
      }
    }
    return envelope.quote;
  }
  if (!indexInflight.has(key)) {
    const p = fetchIndex(yahooSymbol).finally(() => indexInflight.delete(key));
    indexInflight.set(key, p);
  }
  return soon(indexInflight.get(key)!, WAIT_MS);
}

export const getAllIndices = cache(async (): Promise<IndexQuote[]> => {
  const results = await Promise.all(INDICES.map((i) => getIndex(i.name, i.yahooSymbol)));
  return results.filter((q): q is IndexQuote => q !== null);
});
