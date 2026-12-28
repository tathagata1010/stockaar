// What ties one company to another, and only things that can be shown: the same business group,
// the same theme or line of work, one company owning part of another, or an outside investor named
// in both filings. Pure, so the browser can walk the whole web without asking us again.

export type LinkKind = "group" | "owner" | "theme" | "work";
export type Hub = {
  k: LinkKind; n: string;
  /** What they have in common, for a theme. */ about?: string;
  /** Its own page. */ href?: string;
  /** Places in `Web.s`, the largest company first. */ m: number[];
  /** For an owner: what it holds of each, in percent, in the same order. */ p?: number[];
  /** For an owner that is itself listed: its place in `m`. */ self?: number;
  /** An owner few people have heard of. It is left out of the puzzle, which should be won by thinking. */ quiet?: 1;
};
/** Companies in order of size. `d` is the latest day's move in percent. */
export type Web = { at: number; s: string[]; n: string[]; d: (number | null)[]; h: Hub[]; /** Well-known ones the puzzle may use. */ big: number[] };

/** The hubs each company belongs to: who owns it and whose it is before what it does. */
const ORDER: LinkKind[] = ["group", "owner", "theme", "work"];
export function hubsOf(web: Web, puzzle = false): number[][] {
  const out: number[][] = web.s.map(() => []);
  web.h.forEach((h, i) => { if (!puzzle || !h.quiet) h.m.forEach((c) => out[c].push(i)); });
  // An owner whose companies are nearly all one group says what the group already said, so it comes last.
  const groups = web.h.filter((h) => h.k === "group").map((h) => new Set(h.m)), again = web.h.map((h) => h.k === "owner" && groups.some((g) => h.m.filter((c) => g.has(c)).length >= 0.75 * h.m.length));
  // One of each kind first, so that a company's first few links are of different sorts.
  return out.map((every) => {
    const list = every.filter((i) => !again[i]), late = every.filter((i) => again[i]);
    const kinds = ORDER.map((k) => list.filter((i) => web.h[i].k === k).sort((a, b) => web.h[a].m.length - web.h[b].m.length)), mixed: number[] = [];
    for (let r = 0; kinds.some((k) => k[r] !== undefined); r++) for (const k of kinds) if (k[r] !== undefined) mixed.push(k[r]);
    return [...mixed, ...late];
  });
}
export const indexIn = (web: Web, symbol: string | null | undefined) => (symbol ? web.s.indexOf(symbol.toUpperCase()) : -1);

const pct = (v: number) => `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, "")}%`;
/** Without the words every company name carries. */
export const plain = (name: string) => name.replace(/\s+(private|pvt\.?|limited|ltd\.?|llp|inc\.?|pte\.?|l\.?p\.?)(?=[\s,.]|$)\.?/gi, "").replace(/[\s,]+$/, "");
export const hubName = (h: Hub) => (h.k === "group" ? `${h.n} group` : h.self !== undefined ? `Part-owned by ${h.n}` : h.n);
/** Why two companies are joined, as one sentence. */
export function because(web: Web, hub: number, a: number, b: number): string {
  const h = web.h[hub], A = plain(web.n[a]), B = plain(web.n[b]);
  if (h.k === "group") return `Both are part of the ${h.n} group`;
  if (h.k === "owner") {
    const share = (c: number) => h.p![h.m.indexOf(c)], me = h.self === undefined ? -1 : h.m[h.self];
    if (me === a) return `${A} owns ${pct(share(b))} of ${B}`;
    if (me === b) return `${B} owns ${pct(share(a))} of ${A}`;
    return `${h.n} owns ${pct(share(a))} of ${A} and ${pct(share(b))} of ${B}`;
  }
  return h.k === "theme" ? `Both are on our ${h.n} list` : `The same line of work: ${h.n}`;
}
/** What the companies in a hub share, for the heading over them. */
export function sharing(h: Hub): string {
  if (h.k === "owner") return h.self === undefined ? "Named in the filings of each of these" : "It owns part of each of these";
  return h.about ?? (h.k === "work" ? "The same line of work" : "The same business family");
}

/** How many links each company is from `to`. -1 when nothing joins them. */
export function distances(web: Web, hubs: number[][], to: number): number[] {
  const far = web.s.map(() => -1), used = new Set<number>();
  far[to] = 0;
  for (let ring = [to]; ring.length;) {
    const next: number[] = [];
    for (const c of ring) for (const h of hubs[c]) {
      if (used.has(h)) continue;
      used.add(h);
      for (const m of web.h[h].m) if (far[m] < 0) { far[m] = far[c] + 1; next.push(m); }
    }
    ring = next;
  }
  return far;
}
export type Step = { /** The hub that was crossed. */ via: number; /** The company arrived at. */ to: number };
/** The shortest way, and of those the one through the smallest hubs, which says the most. */
export function route(web: Web, hubs: number[][], from: number, to: number): Step[] | null {
  const far = distances(web, hubs, to);
  if (far[from] < 0) return null;
  const known = new Map<number, { cost: number; step: Step | null }>([[to, { cost: 0, step: null }]]);
  const best = (c: number): { cost: number; step: Step | null } => {
    const had = known.get(c);
    if (had) return had;
    let pick: { cost: number; step: Step | null } = { cost: Infinity, step: null };
    for (const h of hubs[c]) for (const m of web.h[h].m) {
      if (far[m] !== far[c] - 1) continue;
      const cost = best(m).cost + web.h[h].m.length + m / 10_000;
      if (cost < pick.cost) pick = { cost, step: { via: h, to: m } };
    }
    known.set(c, pick);
    return pick;
  };
  const out: Step[] = [];
  for (let c = from; c !== to;) { const s = best(c).step!; out.push(s); c = s.to; }
  return out;
}

/* ---------- The daily puzzle ---------- */
export const DOTS_FROM = "2026-12-25";
export const dotsNo = (day: string) => Math.round((Date.parse(day) - Date.parse(DOTS_FROM)) / 86_400_000) + 1;
export const isDotsDay = (day: string, now: string) => /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && day >= DOTS_FROM && day <= now;
export type Pair = { from: number; to: number; best: number };
/** Two well-known companies three or four links apart, the same for everyone that day. */
export function pairOn(web: Web, hubs: number[][], day: string): Pair | null {
  let a = (dotsNo(day) + 7) * 0x9e3779b1;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; };
  // By name, so that a day's order does not follow the day's prices.
  const pool = web.big.filter((c) => hubs[c].length >= 2).sort((x, y) => (web.s[x] < web.s[y] ? -1 : 1));
  if (pool.length < 20) return null;
  let spare: Pair | null = null;
  for (let i = 0; i < 60; i++) {
    const from = pool[Math.floor(next() * pool.length)], to = pool[Math.floor(next() * pool.length)];
    if (from === to) continue;
    const best = distances(web, hubs, to)[from];
    if (best === 3 || best === 4) return { from, to, best };
    if (best === 2) spare ??= { from, to, best };
  }
  return spare;
}
/** What is kept of a day's game. By symbol, because places in the web change. */
export type Game = { path: { h: string; s: string }[]; hints: number; done?: "won" | "shown"; best: number };
export type Games = Record<string, Game>;
export function dotsRun(all: Games, today: string): number {
  let n = 0;
  for (let t = Date.parse(today); ; t -= 86_400_000) {
    const d = new Date(t).toISOString().slice(0, 10), g = all[d];
    if (g?.done === "won") n++; else if (d !== today || g?.done) return n;
    if (d < DOTS_FROM) return n;
  }
}
/** The lines someone sends to a friend. The two ends are the question, so nothing is given away. */
export function dotsShare(web: Web, no: number, pair: Pair, g: Game, url: string): string {
  const ends = `${plain(web.n[pair.from])} to ${plain(web.n[pair.to])}`;
  const line = g.done === "won" ? `🟠${"⚪".repeat(Math.max(0, g.path.length - 1))}🟠` : "🟠⚪⚪❔";
  const did = g.done === "won" ? `${g.path.length} ${g.path.length === 1 ? "link" : "links"}${g.path.length <= pair.best ? ", the fewest possible" : `, best is ${pair.best}`}${g.hints ? `, ${g.hints} ${g.hints === 1 ? "hint" : "hints"}` : ""}` : "not this time";
  return `Connect the dots, no. ${no}\n${ends}: ${did}\n${line}\n${url}`;
}

/* ---------- Where everything stands ---------- */
export type Seat = { x: number; y: number };
/** Places for up to six clusters around a middle. A narrow stage uses its corners. */
export function clusterSeats(n: number, w: number, h: number): Seat[] {
  if (w < 560) {
    const l = Math.max(58, w * 0.21), r = w - l, t = 60, b = h - 100;
    return ([[], [[w / 2, t]], [[l, t], [r, b]], [[l, t], [r, t], [w / 2, b]], [[l, t], [r, t], [l, b], [r, b]]] as [number, number][][])[Math.min(4, n)].map(([x, y]) => ({ x, y }));
  }
  const at = [[], [-90], [180, 0], [-150, -30, 90], [-148, -32, 32, 148], [-90, -14, 52, 128, 194], [-90, -34, 34, 90, 146, 214]][Math.min(6, n)], rx = Math.min(w * 0.38, 360), ry = h / 2 - 96;
  return at.map((d) => ({ x: w / 2 + rx * Math.cos((d * Math.PI) / 180), y: h / 2 - 16 + ry * Math.sin((d * Math.PI) / 180) }));
}
/** Dots along a gently bent line, from the edge of the middle to the edge of a cluster. */
export function threadDots(a: Seat, b: Seat, fromEdge: number, toEdge: number, bend = 0.1, apart = 11): Seat[] {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, cx = a.x + dx / 2 - dy * bend, cy = a.y + dy / 2 + dx * bend, n = Math.max(2, Math.floor((len - fromEdge - toEdge) / apart));
  return Array.from({ length: n + 1 }, (_, i) => { const t = (fromEdge + ((len - fromEdge - toEdge) * i) / n) / len, u = 1 - t; return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y }; });
}
