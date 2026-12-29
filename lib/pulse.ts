// One small file with the latest price of every company and index, for the whole site. Every
// open page reads the same copy from the CDN, so a thousand readers cost what one does:
// a single refresh a minute while the market is open. It lives in this server's memory and the
// CDN only, so it spends none of the Redis allowance.
import { sinceLastClose } from "./constants";
import { getFreshIndices, INDICES, type IndexQuote } from "./market";
import { NSE_SYMBOLS } from "./nse-symbols";
import { getFreshQuotes } from "./upstox";
import { soon } from "./utils";

/** The price, and how far it has moved today in percent. */
export type Tick = [price: number, pct: number];
export type Pulse = { at: number; indices: Record<string, Tick>; stocks: Record<string, Tick> };

const FRESH_MS = 50_000;
/** After a refresh that failed, the source gets a rest before anyone asks again. */
const REST_MS = 20_000;
/** Everyone waits for the same refresh, so one that gets stuck must be let go. */
const LIMIT_MS = 25_000;
/** After the close the source may still hand out a price from before it. Until it does not, it is asked again this often. */
const AGAIN_MS = 10 * 60_000;
const shared = globalThis as typeof globalThis & { __stockaarPulse?: { last: Pulse | null; next: Promise<Pulse | null> | null; failed: number; final?: boolean } };
const held = (shared.__stockaarPulse ??= { last: null, next: null, failed: 0 });
const good = (p: Pulse | null | undefined): p is Pulse => !!p && (Date.now() - p.at < FRESH_MS || (sinceLastClose(p.at) && (!!held.final || Date.now() - p.at < AGAIN_MS)));
/** The closing figures arrive about ten minutes after the last trade. True once every index has its own. */
export const isFinal = (indices: Pick<IndexQuote, "tradedAt">[], now = Date.now()) => indices.length === INDICES.length && indices.every((q) => !!q.tradedAt && sinceLastClose(q.tradedAt + 15 * 60_000, now));
const tick = (price: number, pct: number): Tick => [+price.toFixed(2), +pct.toFixed(3)];

async function build(): Promise<Pulse | null> {
  const [quotes, indices] = await Promise.all([getFreshQuotes(NSE_SYMBOLS.map((s) => ({ symbol: s.symbol, exchange: s.exchange }))), getFreshIndices().catch(() => [])]);
  // Half a market would show the other half as unchanged.
  if (quotes.length < NSE_SYMBOLS.length * 0.6) return null;
  held.final = isFinal(indices);
  return {
    at: Date.now(),
    indices: Object.fromEntries(indices.flatMap((q) => { const slug = INDICES.find((i) => i.yahooSymbol === q.yahooSymbol)?.slug; return slug ? [[slug, tick(q.lastPrice, q.changePct)]] : []; })),
    stocks: Object.fromEntries(quotes.map((q) => [q.symbol, tick(q.lastPrice, q.changePct)])),
  };
}

export async function getPulse(): Promise<Pulse | null> {
  if (good(held.last)) return held.last;
  if (Date.now() - held.failed < REST_MS) return held.last;
  held.next ??= soon(build(), LIMIT_MS).then((p) => { if (p) held.last = p; else held.failed = Date.now(); return held.last; }).finally(() => { held.next = null; });
  return held.next;
}
