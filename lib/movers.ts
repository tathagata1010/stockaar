// The day's biggest moves, read from the shared price file. A slow Yahoo must never hold up
// a page, so after a few seconds the prices stored with the market data answer instead.
import { getPulse } from "./pulse";
import { getUniverse } from "./universe";
import { soon } from "./utils";

export type Mover = { symbol: string; lastPrice: number; changePct: number };
export type Movers = { gainers: Mover[]; losers: Mover[]; updatedAt: number };

const WAIT_MS = 4_000;

export async function getTopMovers(limit = 5): Promise<Movers> {
  const pulse = await soon(getPulse(), WAIT_MS);
  const all: Mover[] = pulse
    ? Object.entries(pulse.stocks).map(([symbol, [lastPrice, changePct]]) => ({ symbol, lastPrice, changePct }))
    : (await getUniverse().catch(() => [])).flatMap((r) => (r.quote ? [{ symbol: r.entry.symbol, lastPrice: r.quote.lastPrice, changePct: r.quote.changePct }] : []));
  // Beyond 25% in a day is almost always an unadjusted split or bonus, not a move.
  const sorted = all.filter((q) => Number.isFinite(q.changePct) && Math.abs(q.changePct) <= 25).sort((a, b) => b.changePct - a.changePct);
  return { gainers: sorted.slice(0, limit), losers: sorted.slice(-limit).reverse(), updatedAt: pulse?.at ?? Date.now() };
}
