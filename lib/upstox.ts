// Quote wrapper — Yahoo Finance v7 bulk (crumb/cookie) + v8 chart fallback.
// Filename kept for import stability — Upstox source itself was removed.

import { cache } from "react";
import { redis, rememberLocally } from "./redis";
import { fetchQuotesFallback } from "./sources";
import { yahooFetch } from "./yahoo/client";

export type Quote = {
  symbol: string;
  exchange: "NSE" | "BSE";
  lastPrice: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  yearHigh?: number;
  yearLow?: number;
  volume?: number;
  updatedAt: number;
};

const CACHE_TTL_SECONDS = 180;
/** Batches larger than this are not written to Redis key by key. */
const BULK = 40;
const YAHOO_BATCH_SIZE = 80;

// Symbols no source recognises (delisted or renamed). Without this, one dead ticker
// re-runs the slow fallback chain on every request.
const UNKNOWN_TTL_MS = 10 * 60_000;
const unknownUntil = new Map<string, number>();

function cacheKey(symbol: string, exchange: string) {
  return `quote:${exchange}:${symbol}`;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export const getQuote = cache(
  async (symbol: string, exchange: "NSE" | "BSE" = "NSE"): Promise<Quote | null> => {
    const [q] = await getQuotes([{ symbol, exchange }]);
    return q ?? null;
  },
);

export async function getQuotes(
  items: { symbol: string; exchange: "NSE" | "BSE" }[],
  opts: { deadline?: number } = {},
): Promise<Quote[]> {
  if (items.length === 0) return [];

  // Dedupe (callers may pass duplicates)
  const seen = new Set<string>();
  const unique: { symbol: string; exchange: "NSE" | "BSE" }[] = [];
  for (const it of items) {
    const k = `${it.exchange}:${it.symbol}`;
    if (seen.has(k)) continue;
    seen.add(k);
    unique.push(it);
  }

  // 1. Batched cache read
  const keys = unique.map((i) => cacheKey(i.symbol, i.exchange));
  const cached = (await redis.mget<(Quote | null)[]>(...keys).catch(() => keys.map(() => null))) as (Quote | null)[];

  const found = new Map<string, Quote>();
  const misses: { symbol: string; exchange: "NSE" | "BSE" }[] = [];
  unique.forEach((it, i) => {
    const q = cached[i];
    if (q) found.set(`${it.exchange}:${it.symbol}`, q);
    else if ((unknownUntil.get(`${it.exchange}:${it.symbol}`) ?? 0) < Date.now()) misses.push(it);
  });

  if (misses.length > 0) {
    const fresh = await fetchManyFromYahoo(misses, opts.deadline);
    for (const q of fresh) found.set(`${q.exchange}:${q.symbol}`, q);

    // Yahoo miss → try NSE public endpoint for any still-missing NSE symbols.
    let nseFresh: Quote[] = [];
    const afterYahooMissing = unique.filter(
      (it) => !found.has(`${it.exchange}:${it.symbol}`),
    );
    if (afterYahooMissing.length > 0 && (!opts.deadline || Date.now() < opts.deadline)) {
      nseFresh = await fetchQuotesFallback(afterYahooMissing);
      for (const q of nseFresh) found.set(`${q.exchange}:${q.symbol}`, q);
    }

    const allFresh = [...fresh, ...nseFresh];
    // Only when other symbols resolved: an outage must not mark everything unknown.
    if (allFresh.length > 0 && (!opts.deadline || Date.now() < opts.deadline)) {
      for (const it of misses) {
        const k = `${it.exchange}:${it.symbol}`;
        if (!found.has(k)) unknownUntil.set(k, Date.now() + UNKNOWN_TTL_MS);
      }
    }
    // A refresh of the whole market wrote 750 keys that expire in three minutes, about a
    // thousand Redis requests an hour for nothing: pages read bulk prices from the stored
    // market data. Large batches stay in this server's memory; small ones go to Redis.
    if (allFresh.length > BULK) {
      for (const q of allFresh) rememberLocally(cacheKey(q.symbol, q.exchange), q, CACHE_TTL_SECONDS);
    } else if (allFresh.length > 0) {
      try {
        const pipe = redis.pipeline();
        for (const q of allFresh) {
          const k = cacheKey(q.symbol, q.exchange);
          pipe.set(k, q, { ex: CACHE_TTL_SECONDS });
        }
        await pipe.exec();
      } catch {}
    }

    // Any symbols still missing after Yahoo + NSE fallback stay missing —
    // the LRU wrapper in `lib/redis.ts` already serves stale-on-fail for the
    // live key, so a separate 7-day `stale:` mirror is no longer worth its
    // per-write cost on the hot path.
  }

  return unique
    .map((it) => found.get(`${it.exchange}:${it.symbol}`))
    .filter((q): q is Quote => q != null);
}

/** The whole list straight from the source, past every cache. For lib/pulse.ts, which is itself the cache. */
export const getFreshQuotes = (items: { symbol: string; exchange: "NSE" | "BSE" }[]): Promise<Quote[]> => fetchYahooV7Bulk(items);

async function fetchManyFromYahoo(
  items: { symbol: string; exchange: "NSE" | "BSE" }[],
  deadline?: number,
): Promise<Quote[]> {
  // Preferred: Yahoo v7 bulk (80/call) with crumb. Auth handled by yahooFetch.
  // Fallback: v8 chart per-symbol if v7 returns empty.
  const bulk = await fetchYahooV7Bulk(items);
  if (bulk.length === 0 && items.length > 0) return fetchYahooChartFallback(items, deadline);
  return bulk;
}

async function fetchYahooV7Bulk(
  items: { symbol: string; exchange: "NSE" | "BSE" }[],
): Promise<Quote[]> {
  const result: Quote[] = [];
  const batches = chunk(items, YAHOO_BATCH_SIZE);

  await Promise.all(
    batches.map(async (batch) => {
      const symbols = batch
        .map((b) => `${b.symbol}${b.exchange === "NSE" ? ".NS" : ".BO"}`)
        .join(",");
      const url =
        `https://query1.finance.yahoo.com/v7/finance/quote` +
        `?symbols=${encodeURIComponent(symbols)}`;
      const res = await yahooFetch(url);
      if (!res || !res.ok) return;
      try {
        const data = await res.json();
        const rows = (data?.quoteResponse?.result ?? []) as Array<Record<string, unknown>>;
        for (const r of rows) {
          const fullSym = String(r.symbol ?? "");
          const exchange: "NSE" | "BSE" = fullSym.endsWith(".BO") ? "BSE" : "NSE";
          const sym = fullSym.replace(/\.(NS|BO)$/i, "").toUpperCase();
          const lastPrice = Number(r.regularMarketPrice);
          if (!Number.isFinite(lastPrice) || lastPrice <= 0) continue;
          const close = Number(r.regularMarketPreviousClose ?? lastPrice);
          const change = Number.isFinite(r.regularMarketChange as number)
            ? (r.regularMarketChange as number)
            : lastPrice - close;
          const changePct = Number.isFinite(r.regularMarketChangePercent as number)
            ? (r.regularMarketChangePercent as number)
            : close
              ? (change / close) * 100
              : 0;
          result.push({
            symbol: sym,
            exchange,
            lastPrice,
            change,
            changePct,
            dayHigh: Number(r.regularMarketDayHigh ?? lastPrice),
            dayLow: Number(r.regularMarketDayLow ?? lastPrice),
            yearHigh: Number(r.fiftyTwoWeekHigh) || undefined,
            yearLow: Number(r.fiftyTwoWeekLow) || undefined,
            volume: Number(r.regularMarketVolume) || undefined,
            updatedAt: Date.now(),
          });
        }
      } catch {}
    }),
  );
  return result;
}

async function fetchYahooChartFallback(
  items: { symbol: string; exchange: "NSE" | "BSE" }[],
  deadline?: number,
): Promise<Quote[]> {
  const YAHOO_CONCURRENCY = 24;
  const result: Quote[] = [];

  for (let i = 0; i < items.length; i += YAHOO_CONCURRENCY) {
    // Bail out once the caller's time budget is exhausted rather than
    // grinding through hundreds of symbols one slow batch at a time —
    // this is the fallback path used when Yahoo's bulk endpoint is down,
    // so it must never be allowed to blow the caller's overall deadline.
    if (deadline && Date.now() >= deadline) break;
    const batch = items.slice(i, i + YAHOO_CONCURRENCY);
    const out = await Promise.all(
      batch.map(async (it) => {
        const ySym = `${it.symbol}${it.exchange === "NSE" ? ".NS" : ".BO"}`;
        const res = await yahooFetch(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym)}?interval=1d&range=1d`,
          { withAuth: false },
        );
        if (!res || !res.ok) return null;
        try {
          const data = await res.json();
          const meta = data?.chart?.result?.[0]?.meta;
          if (!meta) return null;
          const lastPrice = Number(meta.regularMarketPrice);
          if (!Number.isFinite(lastPrice) || lastPrice <= 0) return null;
          const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? lastPrice);
          const change = lastPrice - prevClose;
          const changePct = prevClose ? (change / prevClose) * 100 : 0;
          const q: Quote = {
            symbol: it.symbol,
            exchange: it.exchange,
            lastPrice,
            change,
            changePct,
            dayHigh: Number(meta.regularMarketDayHigh ?? lastPrice),
            dayLow: Number(meta.regularMarketDayLow ?? lastPrice),
            yearHigh: Number(meta.fiftyTwoWeekHigh) || undefined,
            yearLow: Number(meta.fiftyTwoWeekLow) || undefined,
            volume: Number(meta.regularMarketVolume) || undefined,
            updatedAt: Date.now(),
          };
          return q;
        } catch {
          return null;
        }
      }),
    );
    for (const q of out) if (q) result.push(q);
  }
  return result;
}
