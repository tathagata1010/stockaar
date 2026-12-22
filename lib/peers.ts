import { cache } from "react";
import { getUniverse, type UniverseRow } from "./universe";
import type { Sector } from "./nse-symbols";
import { tableGroup } from "./peer-group";

/** The largest companies in the same industry, by NSE's classification (see lib/peer-group.ts). */
export const getPeers = cache(async (
  symbol: string,
  sector: Sector,
  limit = 5,
): Promise<UniverseRow[]> => {
  const universe = await getUniverse();
  const members = new Set(tableGroup(symbol)?.members ?? []);
  if (!members.size) return [];
  return universe
    .filter((r) =>
      members.has(r.entry.symbol) &&
      r.entry.symbol !== symbol &&
      r.fundamentals?.marketCap
    )
    .sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0))
    .slice(0, limit);
});
