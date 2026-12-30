import { cache } from "react";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { getFreshQuotes, getQuotes, type Quote } from "./upstox";
import { getFundamentalsMany, type Fundamentals } from "./fundamentals";
import { NSE_SYMBOLS, type SymbolEntry } from "./nse-symbols";
import { buildScorecard, deriveSignal, type Scorecard, type Signal } from "./scorecard";
import { companyMetrics, magicRanks, type CompanyMetrics } from "./company-metrics";
import { getOutlooks } from "./outlook";
import { getOwners, type OwnersFile } from "./owners";
import { getStakes, promoterNet, type PromoterNet, type StakesFile } from "./stake-changes";
import type { Outlook } from "./outlook-view";
import { getStatements, type Statements } from "./statements";
import { getFiled } from "./filed-results";
import { sinceLastClose } from "./constants";
import { soon } from "./utils";

export type UniverseRow = {
  entry: SymbolEntry;
  quote: Quote | null;
  fundamentals: Fundamentals | null;
  scorecard: Scorecard | null;
  signal: Signal | null;
  rangePosition: number | null;
  /** From four years of statements. Absent until they have been loaded. */
  metrics?: CompanyMetrics | null;
  /** What management said it expects, for companies we have read. */
  outlook?: Outlook | null;
  /** What promoters bought on the exchange in six months, less what they sold. */
  promoters?: PromoterNet | null;
};

const UNIVERSE_KEY = "universe:v6";
// Long soft TTL + generous jitter → very few background rebuilds/day.
// Fundamentals barely change intraday; quote freshness is handled by the quote
// cache separately (so a row's price column refreshes via getQuotes on read).
const SOFT_TTL_MS = 2 * 60 * 60 * 1000;
const SOFT_TTL_JITTER_MS = 15 * 60 * 1000;
const HARD_TTL_SEC = 24 * 60 * 60;
const FUNDAMENTALS_CONCURRENCY = 24;
// Hard wall-clock budget for a full rebuild. Kept comfortably under the
// warm-universe route's `maxDuration` (300s) so the function always returns
// a valid (possibly partial) response instead of being force-killed by the
// platform with nothing saved. Partial fundamentals misses simply aren't
// cached, so the next cron tick resumes and fills them in — the rebuild
// self-heals across runs instead of retrying the same 250+ symbols forever
// whenever Yahoo is slow/unreachable.
const REBUILD_BUDGET_MS = 240_000;
// If a cold rebuild (no cache) doesn't finish quickly, we don't want to
// block SSR for minutes. Callers get an empty universe; the rebuild keeps
// running in the background and populates the LRU/Redis for the next request.
const COLD_REBUILD_WAIT_MS = 12_000;

// A stored list that lacks most prices is mended before the page is built, for as long as a reader
// will wait, and at most once a minute: the source that failed may still be down.
const MEND_WAIT_MS = 5_000;
const MEND_EVERY_MS = 60_000;

type Envelope = { builtAt: number; rows: UniverseRow[] };

// Shared across route bundles so a cold start runs one rebuild, not one per page.
const shared = globalThis as typeof globalThis & { __stockaarUniverse?: Promise<UniverseRow[]> | null; __stockaarMend?: { at: number; run: Promise<UniverseRow[]> } };

export function buildRowFromParts(
  entry: SymbolEntry,
  quote: Quote | null,
  fundamentals: Fundamentals | null,
): UniverseRow {
  const scorecard = fundamentals ? buildScorecard(fundamentals, quote) : null;
  const signal = scorecard ? deriveSignal(scorecard).signal : null;

  const yHigh = quote?.yearHigh ?? fundamentals?.yearHigh;
  const yLow = quote?.yearLow ?? fundamentals?.yearLow;
  const rangePosition =
    quote && yHigh && yLow && yHigh > yLow
      ? ((quote.lastPrice - yLow) / (yHigh - yLow)) * 100
      : null;

  return { entry, quote, fundamentals, scorecard, signal, rangePosition };
}

async function rebuild(): Promise<UniverseRow[]> {
  const deadline = Date.now() + REBUILD_BUDGET_MS;

  // 1. Bulk-fetch ALL quotes in one go (mget + Yahoo v7 bulk).
  const quotes = await getQuotes(
    NSE_SYMBOLS.map((s) => ({ symbol: s.symbol, exchange: s.exchange })),
    { deadline },
  ).catch(() => [] as Quote[]);
  const quoteBy = new Map(quotes.map((q) => [nameOf(q), q]));
  // Batches fail one by one. Ask once more for the ones that did.
  if (quoteBy.size < NSE_SYMBOLS.length * ENOUGH) for (const q of await getFreshQuotes(NSE_SYMBOLS.filter((s) => !quoteBy.has(nameOf(s)))).catch(() => [] as Quote[])) quoteBy.set(nameOf(q), q);

  // 2. Fundamentals: single mget for all cache keys (~1 Redis command vs. 4000
  //    in the per-symbol path), then bounded fan-out to Yahoo only for misses.
  const fundsBy = await getFundamentalsMany(
    NSE_SYMBOLS.map((s) => ({ symbol: s.symbol, exchange: s.exchange })),
    FUNDAMENTALS_CONCURRENCY,
    deadline,
  );

  // A company that could not be read this time keeps its last figures.
  const before = await loadSnapshot<Envelope>(UNIVERSE_KEY).catch(() => null);
  const last = new Map((before?.rows ?? []).map((r) => [`${r.entry.exchange}:${r.entry.symbol}`, r]));

  const rows: UniverseRow[] = NSE_SYMBOLS.map((entry) => {
    const key = `${entry.exchange}:${entry.symbol}`;
    const full = fundsBy.get(key) ?? last.get(key)?.fundamentals;
    // Long text is read from getFundamentals on the stock page; here it would triple the cached size.
    const f = full ? { ...full, longBusinessSummary: undefined, recommendationTrendHistory: undefined } : null;
    return buildRowFromParts(entry, quoteBy.get(key) ?? null, f);
  });

  // Out of time with symbols left? Mark it stale so the next read resumes; finished symbols are cached.
  const complete = fundsBy.size >= NSE_SYMBOLS.length;
  const envelope: Envelope = { builtAt: complete ? Date.now() : Date.now() - SOFT_TTL_MS - SOFT_TTL_JITTER_MS, rows };
  // An outage leaves rows without prices, all of them or most. Keep whatever was saved before it.
  if (priced(rows) || (!before?.rows?.length && rows.some((r) => r.quote))) await saveSnapshot(UNIVERSE_KEY, envelope, HARD_TTL_SEC);
  return rows;
}

function startRebuild(): Promise<UniverseRow[]> {
  return (shared.__stockaarUniverse ??= rebuild().finally(() => { shared.__stockaarUniverse = null; }));
}

type Joined = { rows: UniverseRow[]; statements: Statements | null; outlooks: Record<string, Outlook>; stakes: StakesFile; owners: OwnersFile; out: UniverseRow[] };
let joined: Joined | null = null;

/** Adds statements and outlooks. The same array comes back until one of the sources changes. */
async function join(rows: UniverseRow[]): Promise<UniverseRow[]> {
  const [filed, statements, outlooks, stakes, owners] = await Promise.all([getFiled(), getStatements().catch(() => null), getOutlooks().catch(() => ({}) as Record<string, Outlook>), getStakes(), getOwners()]);
  if (joined?.rows === rows && joined.statements === statements && joined.outlooks === outlooks && joined.stakes === stakes && joined.owners === owners) return joined.out;
  const ranks = statements ? magicRanks(rows.map((r) => ({ symbol: r.entry.symbol, sector: r.entry.sector, marketCap: r.fundamentals?.marketCap, last: statements[r.entry.symbol]?.at(-1) }))) : null;
  const out = rows.map((r) => {
    const years = statements?.[r.entry.symbol];
    return {
      ...r,
      metrics: years ? { ...companyMetrics(years, r.fundamentals, r.entry.sector, filed[r.entry.symbol]), magic: ranks?.get(r.entry.symbol) ?? null } : null,
      outlook: outlooks[r.entry.symbol] ?? null,
      promoters: promoterNet(stakes[r.entry.symbol], owners[r.entry.symbol]),
    };
  });
  joined = { rows, statements, outlooks, stakes, owners, out };
  return out;
}

export const getUniverse = cache(async (): Promise<UniverseRow[]> => join(await loadRows()));

async function loadRows(): Promise<UniverseRow[]> {
  const cached = await loadSnapshot<Envelope | UniverseRow[]>(UNIVERSE_KEY);

  const envelope: Envelope | null =
    Array.isArray(cached) ? { builtAt: 0, rows: cached }
    : cached && typeof cached === "object" && "rows" in cached ? cached
    : null;

  if (envelope && envelope.rows.length) {
    if (!priced(envelope.rows)) return (await soon(mend(envelope), MEND_WAIT_MS)) ?? envelope.rows;
    const age = Date.now() - envelope.builtAt;
    // Jitter the soft-TTL so many concurrent SSR calls don't all trigger a
    // rebuild at the same second (thundering herd on Yahoo + Redis).
    const softExpiry = SOFT_TTL_MS + Math.floor(Math.random() * SOFT_TTL_JITTER_MS);
    if (age > softExpiry && !(complete(envelope.rows) && sinceLastClose(envelope.builtAt))) {
      startRebuild().catch(() => {});
    }
    return envelope.rows;
  }

  return waitForBuildOrEmpty();
}

/** Puts a price on the companies that lack one, leaving the rest of the list as it is. */
export function withPrices(rows: UniverseRow[], quotes: Quote[]): UniverseRow[] {
  const by = new Map(quotes.map((q) => [nameOf(q), q]));
  return rows.map((r) => { const q = r.quote ? undefined : by.get(nameOf(r.entry)); return q ? buildRowFromParts(r.entry, q, r.fundamentals) : r; });
}
/** One at a time, whoever asks, and stored only once it is whole, so that every server gets it. */
function mend(from: Envelope): Promise<UniverseRow[]> {
  const last = shared.__stockaarMend;
  if (last && Date.now() - last.at < MEND_EVERY_MS) return last.run;
  const run = (async () => {
    const rows = withPrices(from.rows, await getFreshQuotes(from.rows.filter((r) => !r.quote).map(({ entry: { symbol, exchange } }) => ({ symbol, exchange }))));
    if (priced(rows)) await saveSnapshot(UNIVERSE_KEY, { ...from, rows } satisfies Envelope, HARD_TTL_SEC);
    return rows;
  })();
  shared.__stockaarMend = { at: Date.now(), run };
  return run;
}

const nameOf = (s: { symbol: string; exchange: string }) => `${s.exchange}:${s.symbol}`;
/** The share of companies that must have a price for a list to stand for the market. */
const ENOUGH = 0.8;
type Parts = Pick<UniverseRow, "quote" | "fundamentals">;
/** Whether nearly every company got a price. Yahoo sometimes answers one batch of eighty and none of the others. */
export const priced = (rows: Parts[]) => rows.filter((r) => r.quote).length > rows.length * ENOUGH;
/** A rebuild that ran out of time is saved as stale, so the next one picks up what is missing. One without prices is never the last word on a day. */
export const complete = (rows: Parts[]) => priced(rows) && rows.filter((r) => r.fundamentals).length > rows.length * 0.9;

async function waitForBuildOrEmpty(): Promise<UniverseRow[]> {
  const build = startRebuild();
  const timeout = new Promise<UniverseRow[]>((resolve) => {
    setTimeout(() => resolve([]), COLD_REBUILD_WAIT_MS);
  });
  return Promise.race([build.catch(() => [] as UniverseRow[]), timeout]);
}

export async function warmUniverse(): Promise<number> {
  const rows = await startRebuild();
  return rows.length;
}
