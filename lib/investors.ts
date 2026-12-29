// Every owner named in the filings, with what their stakes are worth at today's prices.
import { cache } from "react";
import { byOwner, getOwners, type Owner, type OwnersFile, type OwnerStake } from "./owners";
import { NSE_SYMBOLS, type Sector } from "./nse-symbols";
import { getUniverse, type UniverseRow } from "./universe";

const META = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e]));
export type PricedStake = OwnerStake & { name: string; sector: Sector; /** Rupees. Null when we have no market value. */ worth: number | null };
export type Investor = Omit<Owner, "stakes" | "gone"> & { stakes: PricedStake[]; gone: { symbol: string; name: string; was: number }[]; worth: number; at: string };

/** Pure, so it can be tested. Largest stake first. */
export function priced(owner: Owner, caps: Map<string, number>): Investor {
  const stakes = owner.stakes.flatMap((s) => {
    const e = META.get(s.symbol);
    const cap = caps.get(s.symbol);
    return e ? [{ ...s, name: e.name, sector: e.sector, worth: cap ? (cap * s.pct) / 100 : null }] : [];
  }).sort((a, b) => (b.worth ?? 0) - (a.worth ?? 0) || b.pct - a.pct);
  return {
    ...owner, stakes,
    gone: owner.gone.flatMap((g) => { const e = META.get(g.symbol); return e ? [{ ...g, name: e.name }] : []; }),
    worth: stakes.reduce((sum, s) => sum + (s.worth ?? 0), 0),
    at: stakes.reduce((latest, s) => (s.at > latest ? s.at : latest), ""),
  };
}

let last: { file: OwnersFile; universe: UniverseRow[]; out: Investor[] } | null = null;
/** Worked out once per market update, not once per visitor: the list takes several megabytes. */
export const getInvestors = cache(async (): Promise<Investor[]> => {
  const [file, universe] = await Promise.all([getOwners(), getUniverse().catch((): UniverseRow[] => [])]);
  if (last?.file === file && last.universe === universe) return last.out;
  const caps = new Map(universe.flatMap((r) => (r.fundamentals?.marketCap ? [[r.entry.symbol, r.fundamentals.marketCap] as const] : [])));
  const out = [...byOwner(file).values()].map((o) => priced(o, caps)).filter((i) => i.stakes.length > 0);
  last = { file, universe, out };
  return out;
});

/**
 * People get a page a search engine may list only when they are named as an outside
 * shareholder in two companies or more. Anyone else can still be found on this site,
 * because the filing is public, but we do not advertise a private person's one holding.
 */
export const mayBeListed = (i: Pick<Investor, "kind" | "stakes">) => (i.kind === "person" || i.kind === "promoter" || i.kind === "other" ? i.kind === "person" && i.stakes.filter((s) => !s.promoter).length >= 2 : i.stakes.length >= 2);

/** Other people with the same first and last name. Filings do not say whether they are the same person. */
export function sameFirstAndLast(i: Pick<Investor, "kind" | "name" | "slug">, all: Investor[]): Investor[] {
  const ends = (name: string) => { const w = name.toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/); return w.length > 1 && w[0].length > 2 && w.at(-1)!.length > 2 ? `${w[0]} ${w.at(-1)}` : null; };
  const own = i.kind === "person" ? ends(i.name) : null;
  return own ? all.filter((o) => o.kind === "person" && o.slug !== i.slug && ends(o.name) === own) : [];
}

export type PromoterMove = { symbol: string; name: string; net: number; worth: number; last: string };
/** Companies whose promoters bought or sold on the exchange in six months, the most money first. */
export async function promoterMoves(limit = 12): Promise<{ bought: PromoterMove[]; sold: PromoterMove[] }> {
  const rows = await getUniverse().catch(() => []);
  const all = rows.flatMap((r) => (r.promoters && Math.abs(r.promoters.net) >= 0.1 && r.fundamentals?.marketCap ? [{ symbol: r.entry.symbol, name: r.entry.name, net: r.promoters.net, worth: (Math.abs(r.promoters.net) / 100) * r.fundamentals.marketCap, last: r.promoters.last }] : [])).sort((a, b) => b.worth - a.worth);
  return { bought: all.filter((m) => m.net > 0).slice(0, limit), sold: all.filter((m) => m.net < 0).slice(0, limit) };
}

export type StakeMove = { investor: Investor; stake: PricedStake; change: number };
/** The largest changes by outside shareholders, in rupees. */
export function biggestMoves(investors: Investor[], limit = 12): { bought: StakeMove[]; sold: StakeMove[] } {
  const moves = investors.flatMap((investor) => investor.stakes.flatMap((stake) => {
    if (stake.promoter || stake.was === null) return [];
    const change = Number((stake.pct - stake.was).toFixed(2));
    return Math.abs(change) >= 0.25 && stake.worth ? [{ investor, stake, change }] : [];
  }));
  const rupees = (m: StakeMove) => Math.abs(m.change / m.stake.pct) * m.stake.worth!;
  const top = (list: StakeMove[]) => list.sort((a, b) => rupees(b) - rupees(a)).slice(0, limit);
  return { bought: top(moves.filter((m) => m.change > 0)), sold: top(moves.filter((m) => m.change < 0)) };
}
