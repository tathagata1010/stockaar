// The companies somebody follows before they have an account. Only rules, so they can be tested;
// components/saved/store.ts keeps the list in the browser, and it is never sent anywhere.
import { PLANS } from "@/lib/constants";
import type { Facts } from "@/lib/taste";

export type Kept = { s: string; x: "NSE" | "BSE"; /** The price when it was saved, once known. */ p: number | null; at: number; /** The quarter it had last reported by then. */ q?: string };
/** As many as a free account holds, so that signing up never means losing one. */
export const MOST = PLANS.free.maxWatchlistItems;

const SYMBOL = /^[A-Z0-9&-]{1,20}$/;
/** What a browser hands back may be anything. Only what makes sense is kept. */
export function parseKept(text: string | null): Kept[] {
  let v: unknown;
  try { v = JSON.parse(text ?? "[]"); } catch { return []; }
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  return v.flatMap((k): Kept[] => {
    if (!k || typeof k.s !== "string" || !SYMBOL.test(k.s) || seen.has(k.s) || !Number.isFinite(k.at)) return [];
    seen.add(k.s);
    return [{ s: k.s, x: k.x === "BSE" ? "BSE" : "NSE", p: Number.isFinite(k.p) && k.p > 0 ? k.p : null, at: k.at, ...(typeof k.q === "string" ? { q: k.q.slice(0, 10) } : {}) }];
  }).slice(0, MOST);
}

/** The newest first. The same list comes back when it is there already or there is no room. */
export const add = (list: Kept[], k: Kept): Kept[] => (list.length >= MOST || list.some((o) => o.s === k.s) ? list : [k, ...list]);
export const drop = (list: Kept[], s: string): Kept[] => (list.some((k) => k.s === s) ? list.filter((k) => k.s !== s) : list);
export const priced = (list: Kept[], s: string, p: number): Kept[] => (p > 0 && list.some((k) => k.s === s && k.p === null) ? list.map((k) => (k.s === s && k.p === null ? { ...k, p } : k)) : list);
/** Notes the last quarter of the ones just saved, so that the next one can be told apart. */
export function noted(list: Kept[], f: Facts): Kept[] {
  if (list.every((k) => k.q !== undefined)) return list;
  let changed = false;
  const next = list.map((k) => { const q = k.q === undefined ? f.q[f.s.indexOf(k.s)] : null; if (!q) return k; changed = true; return { ...k, q }; });
  return changed ? next : list;
}

const dayOf = (at: number) => new Date(at + 19_800_000).toISOString().slice(0, 10);
export type Row = Kept & { n: string; sector: string | null; price: number | null; today: number | null; /** Percent since it was saved, splits allowed for. */ since: number | null; /** What came out after that. */ news: "results" | "call" | null };

/** Each saved company with today's price beside it. */
export function rowsOf(list: Kept[], f: Facts | null, tick: (s: string) => readonly [number, number] | null | undefined, name: (s: string) => string | undefined, now = Date.now()): Row[] {
  return list.map((k) => {
    const i = f ? f.s.indexOf(k.s) : -1, live = tick(k.s), price = live?.[0] ?? (i >= 0 ? f!.p[i] : null), from = dayOf(k.at);
    const times = (f?.splits[k.s] ?? []).reduce((n, [day, t]) => (day > from ? n * t : n), 1);
    // On the day itself the move since then says no more than the move today.
    const since = price && k.p && now - k.at > 12 * 3_600_000 ? ((price * times) / k.p - 1) * 100 : null;
    const q = i >= 0 ? f!.q[i] : null, call = i >= 0 ? f!.k[i] : null;
    return { ...k, n: (i >= 0 ? f!.n[i] : undefined) ?? name(k.s) ?? k.s, sector: i >= 0 ? f!.secs[f!.c[i]] : null, price, today: live?.[1] ?? (i >= 0 ? f!.d[i] : null), since, news: q && k.q && q > k.q ? "results" : call && call > from ? "call" : null };
  });
}

export type Spot = { s: string; /** 0 to 1 along the line, from the biggest fall to the biggest rise. */ x: number; /** How many places up it stands, where two would touch. */ up: number };
/**
 * Everyone on one line by today's move, with nought in the middle. Logos that would touch
 * stand on each other. `wide` is how much of the line one logo covers.
 */
export function lineUp(rows: { s: string; today: number | null }[], wide: number): { spots: Spot[]; edge: number } {
  const known = rows.filter((r): r is { s: string; today: number } => r.today !== null && Number.isFinite(r.today));
  const edge = Math.max(1, Math.ceil(Math.max(0, ...known.map((r) => Math.abs(r.today)))));
  const spots: Spot[] = [];
  for (const r of [...known].sort((a, b) => Math.abs(a.today) - Math.abs(b.today))) {
    // The ends leave room for half a logo.
    const x = wide / 2 + ((r.today / edge + 1) / 2) * (1 - wide);
    let up = 0;
    while (spots.some((o) => o.up === up && Math.abs(o.x - x) < wide)) up++;
    spots.push({ s: r.s, x, up });
  }
  return { spots, edge };
}
