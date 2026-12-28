// What someone looks for, worked out from the companies they open. It is counting, not a model:
// what do these companies have in common that companies in general do not? Every trait is a
// filter of the screener, so whatever is learned here can be opened there and checked.
// Everything in this file runs in the visitor's own browser.

export type Trait = {
  id: string;
  /** The same thing as a filter of the screener. */
  k: string; v: string;
  /** Two traits of one group say much the same, so only the stronger is used. */
  group: string;
  /** "Owes little", said of one company, and "owe little", said of many. */
  one: string; many: string;
  /** The rule in plain words. */
  rule: string;
};

export const TRAITS: Trait[] = [
  { id: "debt", k: "deMax", v: "50", group: "debt", one: "Owes little", many: "owe little", rule: "Debt under half of shareholders' money" },
  { id: "quality", k: "roceMin", v: "18", group: "quality", one: "Earns well on its money", many: "earn well on their money", rule: "Return on capital of 18% or more" },
  { id: "growth", k: "earnGrowMin", v: "15", group: "growth", one: "Profit is rising now", many: "are growing profit now", rule: "Latest quarter up 15% or more on a year ago" },
  { id: "record", k: "profit3Min", v: "12", group: "record", one: "Profit up for years", many: "have grown profit for years", rule: "12% a year or more, over three years" },
  { id: "cheap", k: "peMax", v: "25", group: "price", one: "Not expensive", many: "are not expensive", rule: "P/E of 25 or less" },
  { id: "dear", k: "peMin", v: "50", group: "price", one: "Priced for a lot of growth", many: "are priced for a lot of growth", rule: "P/E of 50 or more" },
  { id: "high", k: "offHighMax", v: "10", group: "place", one: "Close to its high", many: "trade close to their high", rule: "Within 10% of the one-year high" },
  { id: "dip", k: "offHighMin", v: "30", group: "place", one: "Far below its high", many: "have fallen far from their high", rule: "30% or more under the one-year high" },
  { id: "runner", k: "r1yMin", v: "40", group: "year", one: "Up a lot in a year", many: "are up a lot in a year", rule: "Price up 40% or more" },
  { id: "income", k: "divMin", v: "2", group: "income", one: "Pays a fair dividend", many: "pay a fair dividend", rule: "2% of the price a year, or more" },
  { id: "cash", k: "cashMin", v: "90", group: "cash", one: "Profit arrives as cash", many: "turn profit into cash", rule: "90% or more of it, over three years" },
  { id: "calm", k: "betaMax", v: "0.8", group: "calm", one: "Swings less than the market", many: "swing less than the market", rule: "Beta of 0.8 or less" },
  { id: "outlook", k: "outlook", v: "positive", group: "outlook", one: "Management expects growth", many: "have a management that expects growth", rule: "From its latest earnings call" },
  { id: "large", k: "cap", v: "large", group: "size", one: "A large company", many: "are large", rule: "Worth ₹50,000 crore or more" },
  { id: "small", k: "cap", v: "small", group: "size", one: "A small company", many: "are small", rule: "Worth under ₹10,000 crore" },
];

/** Every company in columns, the same file for every visitor (lib/you-facts.ts). */
export type Facts = {
  at: string;
  /** Trait ids, in the order of the bits in `has`. */
  traits: string[];
  secs: string[];
  s: string[]; n: string[];
  /** Index into `secs`. */
  c: number[];
  has: number[];
  p: (number | null)[]; d: (number | null)[]; y: (number | null)[];
  pe: (number | null)[]; ey: (number | null)[]; rc: (number | null)[]; de: (number | null)[]; dy: (number | null)[]; mc: (number | null)[];
  /** Last quarter reported and last earnings call read, as days. */
  q: (string | null)[]; k: (string | null)[];
  nifty: { days: string[]; closes: number[] };
  splits: Record<string, [day: string, times: number][]>;
};

/** How much a company counts, for what someone looks for or against it. */
export type Weight = { s: string; w: number };

export type Lean = {
  /** A trait's id, or "sector:IT". */
  id: string; one: string; many: string; rule: string; group: string;
  k: string; v: string;
  /** How many of theirs have it, of how many, and the share of all companies that do. */
  n: number; of: number; base: number;
  /** How surprising that is, in standard steps. */
  z: number;
  /** Clear enough to count without being asked. */
  clear: boolean;
};

export const NEEDED = 4;
/** More than this is a list nobody can keep in their head. */
const MOST = 4;
/** A few companies prove little, so every share starts part of the way back at the usual one. */
const PULL = 1.5;

export const sectorLean = (sec: string) => `sector:${sec}`;
const cache = new WeakMap<Facts, { at: Map<string, number>; bit: Map<string, number> }>();
function lookup(f: Facts) {
  let c = cache.get(f);
  if (!c) cache.set(f, (c = { at: new Map(f.s.map((s, i) => [s, i])), bit: new Map(f.traits.map((t, i) => [t, i])) }));
  return c;
}
export const placeOf = (f: Facts, s: string): number => lookup(f).at.get(s) ?? -1;

/** Whether company `i` has a trait or is in a sector. */
export function has(f: Facts, i: number, id: string): boolean {
  if (id.startsWith("sector:")) return f.secs[f.c[i]] === id.slice(7);
  const b = lookup(f).bit.get(id);
  return b !== undefined && (f.has[i] & (1 << b)) !== 0;
}

/** Everything that could set these companies apart, the most striking first. */
export function leansOf(f: Facts, liked: Weight[], against: Weight[] = []): Lean[] {
  const mine = liked.flatMap((x) => { const i = placeOf(f, x.s); return i < 0 ? [] : [{ i, w: x.w }]; });
  const not = against.flatMap((x) => { const i = placeOf(f, x.s); return i < 0 ? [] : [{ i, w: x.w }]; });
  if (!mine.length) return [];
  const all = mine.reduce((a, x) => a + x.w, 0), strong = all ** 2 / mine.reduce((a, x) => a + x.w ** 2, 0);
  const weigh = (t: Omit<Lean, "n" | "of" | "base" | "z" | "clear">): Lean => {
    const base = f.s.reduce((a, _, i) => a + Number(has(f, i, t.id)), 0) / f.s.length, ours = mine.filter((x) => has(f, x.i, t.id));
    // Something turned down with the trait speaks against it. Without it, it says nothing.
    const share = (ours.reduce((a, x) => a + x.w, 0) + PULL * base) / (all + PULL + not.reduce((a, x) => a + (has(f, x.i, t.id) ? x.w : 0), 0));
    const z = base > 0 && base < 1 ? (share - base) / Math.sqrt((base * (1 - base)) / strong) : 0;
    return { ...t, n: ours.length, of: mine.length, base, z, clear: ours.length >= 3 && ours.length >= mine.length / 2 && share - base >= 0.12 && z >= 1 };
  };
  const sectors = [...new Set(mine.map((x) => f.c[x.i]))].map((c) => f.secs[c]);
  return [
    ...TRAITS.filter((t) => lookup(f).bit.has(t.id)).map((t) => weigh(t)),
    ...sectors.map((s) => weigh({ id: sectorLean(s), one: `In ${s}`, many: `are in ${s}`, rule: "The same line of work", group: "sector", k: "sector", v: s })),
  ].sort((a, b) => b.z - a.z);
}

/** The few that describe someone best. `on` and `off` are what they switched themselves. */
export function tasteOf(leans: Lean[], on: string[] = [], off: string[] = []): Lean[] {
  const out = leans.filter((l) => on.includes(l.id));
  for (const l of leans) {
    if (out.length >= MOST) break;
    if (l.clear && !off.includes(l.id) && !out.some((o) => o.group === l.group)) out.push(l);
  }
  return out.sort((a, b) => b.z - a.z);
}

export type Match = { i: number; /** Which of the taste it has, in that order. */ fits: boolean[]; n: number; like: number };

/** Every company they have not opened, the closest to theirs first. */
export function matchesOf(f: Facts, leans: Lean[], taste: Lean[], skip: ReadonlySet<string>): Match[] {
  // How much likelier each trait is among theirs, so that ties are settled by everything else they share.
  const odds = leans.map((l) => { const p = Math.min(0.95, Math.max(0.05, (l.n + PULL * l.base) / (l.of + PULL))), b = Math.min(0.98, Math.max(0.02, l.base)); return { id: l.id, yes: Math.log(p / b), no: Math.log((1 - p) / (1 - b)) }; });
  return f.s.flatMap((s, i) => {
    if (skip.has(s)) return [];
    const fits = taste.map((t) => has(f, i, t.id));
    return [{ i, fits, n: fits.filter(Boolean).length, like: odds.reduce((a, o) => a + (has(f, i, o.id) ? o.yes : o.no), 0) }];
  }).sort((a, b) => b.n - a.n || b.like - a.like);
}

/** How many of the taste a company must have to count as close: all of it, or one fewer when hardly any have it all. */
export function closeAt(matches: Match[], size: number): number {
  for (let k = size; k > Math.max(1, size / 2); k--) if (matches.filter((m) => m.n >= k).length >= 8) return k;
  return Math.max(1, Math.ceil(size / 2));
}

/** Nearly everything they look for, wherever a list is marked. With only two things to go by, both. */
export const fitsWell = (n: number, size: number) => size > 1 && n >= (size === 2 ? 2 : size - 1);

/** The taste as a screener link, and how many companies that finds. */
export function screenOf(f: Facts, taste: Lean[]): { href: string; count: number } {
  return { href: `/screener?${new URLSearchParams(taste.map((t) => [t.k, t.v]))}`, count: f.s.filter((_, i) => taste.every((t) => has(f, i, t.id))).length };
}

/** "They owe little, trade close to their high and are in IT." */
export function tasteWords(taste: Lean[]): string {
  const w = taste.map((t) => t.many);
  return w.length < 2 ? w.join("") : `${w.slice(0, -1).join(", ")} and ${w.at(-1)}`;
}

const mix = (n: number) => { let x = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); return (x ^ (x >>> 15)) >>> 0; };
export const seedOf = (text: string) => { let h = 7; for (const ch of text) h = mix(h * 31 + ch.charCodeAt(0)); return h; };

/** One known company a day that shares as little as possible with the rest, so the list does not become a mirror. */
export function outsideOf(f: Facts, matches: Match[], day: string): Match | null {
  const known = [...matches].sort((a, b) => (f.mc[b.i] ?? 0) - (f.mc[a.i] ?? 0)).slice(0, 200), least = Math.min(...known.map((m) => m.n)), from = known.filter((m) => m.n === least).sort((a, b) => a.like - b.like).slice(0, 25);
  return from.length ? from[seedOf(day) % from.length] : null;
}

// Blind picks: two companies without their names, each better at something.

/** The four figures shown, and which way is usually called better. */
export const BLIND = [
  { k: "ey", up: true, took: "faster growth" }, { k: "pe", up: false, took: "the lower price" }, { k: "de", up: false, took: "less debt" }, { k: "y", up: true, took: "the better year" },
] as const;
const winsOf = (f: Facts, a: number, b: number) => BLIND.map(({ k, up }) => (up ? f[k][a]! > f[k][b]! : f[k][a]! < f[k][b]!));

/** Two companies with a real choice between them: each is ahead on two of the four figures, and clearly so. */
export function blindPair(f: Facts, seed: number, used: ReadonlySet<string>): [number, number] | null {
  const pool = f.s.map((_, i) => i).filter((i) => !used.has(f.s[i]) && !["Banks", "NBFC", "Insurance"].includes(f.secs[f.c[i]]) && BLIND.every(({ k }) => f[k][i] !== null) && f.pe[i]! > 0 && f.pe[i]! < 150 && Math.abs(f.ey[i]!) < 200)
    .sort((a, b) => (f.mc[b] ?? 0) - (f.mc[a] ?? 0)).slice(0, 320);
  let best: [number, number] | null = null, most = -1;
  for (let k = 0; k < 240 && pool.length > 1; k++) {
    const a = pool[mix(seed + k * 2) % pool.length], b = pool[mix(seed + k * 2 + 1) % pool.length];
    if (a === b || winsOf(f, a, b).filter(Boolean).length !== 2) continue;
    if (Math.abs(f.ey[a]! - f.ey[b]!) < 8 || Math.abs(f.pe[a]! - f.pe[b]!) < 5 || Math.abs(f.y[a]! - f.y[b]!) < 8 || Math.abs(f.de[a]! - f.de[b]!) < 3) continue;
    let apart = 0; for (let x = f.has[a] ^ f.has[b]; x; x &= x - 1) apart++;
    if (apart > most) { most = apart; best = [a, b]; }
  }
  return best;
}

/** What a run of picks says: the figure they followed most, and the one they gave up most. */
export function blindSays(f: Facts, picks: { won: string; lost: string }[]): { text: string; took: { what: string; n: number }[]; of: number } | null {
  const rounds = picks.flatMap((p) => { const a = placeOf(f, p.won), b = placeOf(f, p.lost); return a < 0 || b < 0 || !BLIND.every(({ k }) => f[k][a] !== null && f[k][b] !== null) ? [] : [winsOf(f, a, b)]; });
  if (!rounds.length) return null;
  const took = BLIND.map((x, j) => ({ what: x.took, n: rounds.filter((r) => r[j]).length })), sorted = [...took].sort((a, b) => b.n - a.n), top = sorted[0], low = sorted.at(-1)!, of = rounds.length;
  const even = top.n - low.n < 2, times = (n: number) => (n === of ? "every time" : n === 0 ? "never" : n === 1 ? "once" : `${n} times in ${of}`);
  return { of, took, text: even ? "No figure ruled your choices. You weighed them all." : `You took ${top.what} ${times(top.n)}, and ${low.what} ${times(low.n)}.` };
}
