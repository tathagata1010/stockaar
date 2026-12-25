// The world's large share markets: when each is open, in Indian time, and how it last did.
// One request to Yahoo covers them all, at most every ten minutes however many people look.
import { cache } from "react";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { MARKETS, readWorld, type WorldRow } from "./world-hours";
import { yahooFetch } from "./yahoo/client";

type Held = { builtAt: number; rows: WorldRow[] };
const KEY = "world:v1", FRESH_MS = 10 * 60_000;
const shared = globalThis as typeof globalThis & { __stockaarWorld?: Promise<Held | null> | null };
async function build(): Promise<Held | null> {
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(MARKETS.map((m) => m.feed).join(","))}`).catch(() => null);
  const rows = res?.ok ? readWorld((await res.json().catch(() => null))?.quoteResponse?.result ?? [], Date.now()) : [];
  if (rows.length < 6) return null;
  const held = { builtAt: Date.now(), rows };
  await saveSnapshot<Held>(KEY, held, 3 * 86_400).catch(() => {});
  return held;
}
export const getWorld = cache(async (): Promise<Held | null> => {
  const held = await loadSnapshot<Held>(KEY, 600).catch(() => null);
  if (held && Date.now() - held.builtAt < FRESH_MS) return held;
  const next = (shared.__stockaarWorld ??= build().finally(() => { shared.__stockaarWorld = null; }));
  // A little old is good enough to answer with while a new one loads.
  if (held && Date.now() - held.builtAt < 3 * 3_600_000) { next.catch(() => {}); return held; }
  return (await next.catch(() => null)) ?? held;
});
