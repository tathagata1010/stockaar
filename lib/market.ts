import { redis } from "./redis";
import { getQuotes, type Quote } from "./upstox";
import { NSE_SYMBOLS } from "./nse-symbols";
import { yahooFetch } from "./yahoo/client";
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
// Yahoo indices are ~15 min delayed; there's no value in refreshing more than
// once every 10–15 minutes. A tight SWR window causes every ticker poll (every
// 30–60s per open tab) to trigger a background Yahoo fetch + Upstash write,
// burning quota for no visible freshness gain.
const INDEX_SOFT_TTL_MS = 15 * 60_000;
const MOVERS_TTL = 30 * 60;

type IndexEnvelope = { quote: IndexQuote; builtAt: number };
const indexInflight = new Map<string, Promise<IndexQuote | null>>();
// v2: day changes now come from Yahoo's own figure (see readIndexQuote).
const indexKey = (yahooSymbol: string) => `index:v2:${yahooSymbol}`;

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

let allIndices: Promise<IndexQuote[]> | null = null;
/** One request covers every index, so asking for one refreshes them all. */
async function fetchIndices(): Promise<IndexQuote[]> {
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(INDICES.map((i) => i.yahooSymbol).join(","))}`).catch(() => null);
  if (!res?.ok) return [];
  const rows = ((await res.json().catch(() => null))?.quoteResponse?.result ?? []) as Record<string, unknown>[];
  const quotes = INDICES.flatMap((i) => { const r = rows.find((x) => x.symbol === i.yahooSymbol); const q = r && readIndexQuote(i.name, i.yahooSymbol, r); return q ? [q] : []; });
  await Promise.all(quotes.map((quote) => redis.set(indexKey(quote.yahooSymbol), { quote, builtAt: Date.now() } satisfies IndexEnvelope, { ex: INDEX_TTL }).catch(() => {})));
  return quotes;
}
async function fetchIndex(yahooSymbol: string): Promise<IndexQuote | null> {
  allIndices ??= fetchIndices().finally(() => { allIndices = null; });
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
    if (Date.now() - envelope.builtAt > INDEX_SOFT_TTL_MS) {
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
  return indexInflight.get(key)!;
}

export const getAllIndices = cache(async (): Promise<IndexQuote[]> => {
  const results = await Promise.all(INDICES.map((i) => getIndex(i.name, i.yahooSymbol)));
  return results.filter((q): q is IndexQuote => q !== null);
});

export type Movers = { gainers: Quote[]; losers: Quote[]; updatedAt: number };

export async function getTopMovers(limit = 5): Promise<Movers> {
  const cacheKey = `movers:top:${limit}`;
  const cached = await redis.get<Movers>(cacheKey).catch(() => null);
  if (cached && (cached.gainers?.length || cached.losers?.length)) return cached;

  // Movers only need quotes (changePct). Avoid universe (fundamentals fan-out is
  // slow cold — 750 Yahoo quoteSummary calls with 8s timeouts). Quotes come from
  // Yahoo v7 bulk (80/call), so the whole set is a few parallel HTTP hits.
  const quotes = await getQuotes(
    NSE_SYMBOLS.map((s) => ({ symbol: s.symbol, exchange: s.exchange })),
  ).catch(() => [] as Quote[]);

  // Beyond 25% in a day is almost always an unadjusted split or bonus, not a move.
  const valid = quotes.filter((q) => Number.isFinite(q.changePct) && Math.abs(q.changePct) <= 25);
  const sorted = [...valid].sort((a, b) => b.changePct - a.changePct);
  const movers: Movers = {
    gainers: sorted.slice(0, limit),
    losers: sorted.slice(-limit).reverse(),
    updatedAt: Date.now(),
  };

  if (movers.gainers.length || movers.losers.length) {
    await redis.set(cacheKey, movers, { ex: MOVERS_TTL }).catch(() => {});
  }
  return movers;
}
