// The latest earnings call of every company we have read. The bulk read ships with the
// code (concall-seed.json, `npm run concalls`); calls the hourly job reads afterwards are
// kept in the snapshot store and win when they are newer.
import { cache } from "react";
import type { Concall } from "./guidance/concall";
import seed from "./concall-seed.json";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";

const KEY = "concalls:v1";
const KEEP_SEC = 200 * 86_400;

const SEED = seed as unknown as Record<string, Concall>;
let joined: { fresh: Record<string, Concall>; out: Record<string, Concall> } | null = null;

/** The same object comes back until a new call is stored, so nothing downstream is worked out twice. */
export function joinCalls(base: Record<string, Concall>, fresh: Record<string, Concall>): Record<string, Concall> {
  const out = { ...base };
  for (const [symbol, c] of Object.entries(fresh)) if (!out[symbol] || c.at > out[symbol].at) out[symbol] = c;
  return out;
}

export const getConcalls = cache(async (): Promise<Record<string, Concall>> => {
  const fresh = await loadSnapshot<Record<string, Concall>>(KEY, 600).catch(() => null);
  if (!fresh) return SEED;
  if (joined?.fresh !== fresh) joined = { fresh, out: joinCalls(SEED, fresh) };
  return joined.out;
});

/** Called by the hourly job after it reads a new call. */
export async function saveConcall(symbol: string, call: Concall): Promise<void> {
  const fresh = (await loadSnapshot<Record<string, Concall>>(KEY, 60).catch(() => null)) ?? {};
  if (fresh[symbol] && fresh[symbol].at >= call.at) return;
  await saveSnapshot(KEY, { ...fresh, [symbol]: call }, KEEP_SEC, 600);
}

export type Changes = { raised: number; cut: number; kept: number };
export const changesOf = (c: Concall): Changes => ({
  raised: c.outlook.filter((o) => o.change === "raised").length,
  cut: c.outlook.filter((o) => o.change === "cut").length,
  kept: c.outlook.filter((o) => o.change === "kept").length,
});
