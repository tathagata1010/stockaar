// How the app learns what one person comes for. It counts what they open and what they pass
// over, by the time of day, and lets old habits fade. Every choice made from it is a draw, not
// a ranking: things they like come up most, and things it is unsure of still get their turn.
// Only arithmetic here. The counts live in the visitor's browser (components/learner/store.ts),
// and this file never talks to a server.
import type { FeatureId } from "./journeys";
import { seedOf } from "./taste";

/** Before the market opens, while it is open, after it closes, and on weekends. */
export type Moment = 0 | 1 | 2 | 3;
export const MOMENTS = ["before the market opens", "while the market is open", "after the market closes", "at weekends"] as const;
export function momentOf(now: number): Moment {
  const ist = new Date(now + 19_800_000), day = ist.getUTCDay(), min = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return day === 0 || day === 6 ? 3 : min < 240 ? 2 : min < 555 ? 0 : min < 930 ? 1 : 2;
}

/** What is known about one tool: times it was wanted and times it was passed over, in all and by moment. */
export type Arm = { y: number; n: number; /** Wanted and passed over, for each moment in turn. */ m: number[]; at: number };
export type Learnt = {
  v: 1;
  /** Off means nothing is counted and every page keeps its usual order. */
  on: boolean;
  arms: Partial<Record<FeatureId, Arm>>;
  /** Which tool was opened after which. */
  go: Partial<Record<FeatureId, Partial<Record<FeatureId, number>>>>;
  last: { id: FeatureId; at: number } | null;
  /** What they said themselves, which counts for more than anything counted: 1 more of it, -1 none. */
  say: Partial<Record<FeatureId, 1 | -1>>;
  /** Cards already met, newest last, so that none comes twice in a fortnight. */
  met: string[];
  /** Today's cards: how many were gone through, and how many guesses came close. */
  day: { d: string; done: number; right: number; of: number } | null;
  /** All guesses so far. */
  eye: { right: number; of: number };
  /** The monthly amount they last typed, used wherever one is asked for. */
  monthly: number | null;
};
export const NEW: Learnt = { v: 1, on: true, arms: {}, go: {}, last: null, say: {}, met: [], day: null, eye: { right: 0, of: 0 }, monthly: null };

const DAY = 86_400_000, HALF = 21 * DAY, SITTING = 30 * 60_000;
const none = (at: number): Arm => ({ y: 0, n: 0, m: [0, 0, 0, 0, 0, 0, 0, 0], at });
/** Counts fade by half in three weeks, so the app follows someone who changes. */
const faded = (a: Arm, now: number): Arm => { const k = 0.5 ** (Math.max(0, now - a.at) / HALF); return { y: a.y * k, n: a.n * k, m: a.m.map((v) => v * k), at: now }; };
const armOf = (l: Learnt, id: FeatureId, now: number): Arm => { const a = l.arms[id]; return a ? faded(a, now) : none(now); };

/** Adds to one tool. Below zero is a pass. */
export function note(l: Learnt, id: FeatureId, by: number, now: number): Learnt {
  if (!l.on || !by) return l;
  const a = armOf(l, id, now), k = momentOf(now) * 2 + Number(by < 0), size = Math.abs(by);
  return { ...l, arms: { ...l.arms, [id]: { ...a, y: a.y + (by > 0 ? size : 0), n: a.n + (by < 0 ? size : 0), m: a.m.map((v, i) => (i === k ? v + size : v)) } } };
}
/** What each thing someone does counts for. */
export const COUNTS = { opened: 0.6, minute: 0.4, answered: 0.4, openedCard: 1.2, more: 2, fewer: -2, skipped: -0.7, passedBy: -0.15 } as const;

/** A tool was opened: it was wanted, and it followed the one before it. */
export function moved(l: Learnt, to: FeatureId, now: number): Learnt {
  if (!l.on) return l;
  if (l.last?.id === to) return { ...l, last: { id: to, at: now } };
  const next = note(l, to, COUNTS.opened, now), from = l.last && now - l.last.at < SITTING ? l.last.id : null;
  if (!from) return { ...next, last: { id: to, at: now } };
  // The others lose a little each time, so a new habit overtakes an old one.
  const was = Object.fromEntries(Object.entries(l.go[from] ?? {}).map(([k, v]) => [k, v * 0.9]).filter(([, v]) => (v as number) > 0.2)) as Partial<Record<FeatureId, number>>;
  return { ...next, go: { ...l.go, [from]: { ...was, [to]: (was[to] ?? 0) + 1 } }, last: { id: to, at: now } };
}
/** Where they mostly go from here. Two times at least, and more often than not nearly. */
export function usuallyNext(l: Learnt, from: FeatureId | undefined, skip: readonly FeatureId[] = []): FeatureId | null {
  if (!l.on || !from) return null;
  const all = (Object.entries(l.go[from] ?? {}) as [FeatureId, number][]).filter(([id]) => l.say[id] !== -1), sum = all.reduce((s, [, n]) => s + n, 0);
  const top = all.filter(([id]) => !skip.includes(id)).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] >= 1.8 && top[1] / sum >= 0.35 ? top[0] : null;
}

/** Sure of nothing, a tool starts a little under even. What is seen at this time of day counts more than the rest. */
function odds(l: Learnt, id: FeatureId, moment: Moment, now: number): [yes: number, no: number] {
  const a = armOf(l, id, now), more = l.say[id] === 1 ? 5 : 0;
  return [1 + a.y + 1.5 * a.m[moment * 2] + more, 1.5 + a.n + 1.5 * a.m[moment * 2 + 1]];
}
/** How likely they are to want it, 0 to 1. */
export const liking = (l: Learnt, id: FeatureId, now: number, moment = momentOf(now)): number => { if (l.say[id] === -1) return 0; const [y, n] = odds(l, id, moment, now); return y / (y + n); };
/** How much is known about a tool, or about this person altogether. */
export const known = (l: Learnt, id: FeatureId, now: number): number => { const a = armOf(l, id, now); return a.y + a.n; };
export const knownInAll = (l: Learnt, now: number): number => (Object.keys(l.arms) as FeatureId[]).reduce((s, id) => s + known(l, id, now), 0);
/** Below this the app has too little to go on, and keeps its usual order. */
export const ENOUGH = 5;

/** The same seed gives the same numbers, so a page does not reshuffle itself while it is read. */
export function dice(seed: string): () => number {
  let x = seedOf(seed) || 1;
  return () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function gamma(shape: number, roll: () => number): number {
  const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll()), v = (1 + c * x) ** 3;
    if (v > 0 && Math.log(1 - roll()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}
/** One draw from what is believed about a tool. Little evidence gives a wide draw, which is how something new gets its turn. */
export function draw(l: Learnt, id: FeatureId, now: number, roll: () => number): number {
  if (l.say[id] === -1) return 0;
  const [y, n] = odds(l, id, momentOf(now), now), a = gamma(y, roll), b = gamma(n, roll);
  return a / (a + b);
}

/** Tools in the order this person is likely to want them now. The same all through one part of a day, and the given order until enough is known. */
export function ordered<T extends FeatureId>(ids: readonly T[], l: Learnt, now: number, seed = ""): T[] {
  if (!l.on || (knownInAll(l, now) < ENOUGH && !Object.keys(l.say).length)) return [...ids];
  const roll = dice(`${dayOf(now)}${momentOf(now)}${seed}`), score = new Map(ids.map((id) => [id, l.say[id] === -1 ? -1 : 0.7 * liking(l, id, now) + 0.3 * draw(l, id, now, roll)]));
  return [...ids].sort((a, b) => score.get(b)! - score.get(a)!);
}
export const dayOf = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10);

/** A suggestion shown again and again and never taken. It makes room for another. */
export const ignored = (l: Learnt, id: FeatureId, now: number): boolean => { const a = armOf(l, id, now); return l.on && l.say[id] !== 1 && (l.say[id] === -1 || (a.n >= 1.2 && a.y < a.n * 0.35)); };

export type Habit = { moment: Moment; id: FeatureId; size: number };
/** The tool each part of the day belongs to, where there is one. */
export function habitsOf(l: Learnt, now: number, skip: readonly FeatureId[] = []): Habit[] {
  return ([0, 1, 2, 3] as Moment[]).flatMap((moment) => {
    const all = (Object.keys(l.arms) as FeatureId[]).filter((id) => !skip.includes(id) && l.say[id] !== -1).map((id) => ({ id, size: armOf(l, id, now).m[moment * 2] })).sort((a, b) => b.size - a.size);
    return all[0] && all[0].size >= 1.5 ? [{ moment, ...all[0] }] : [];
  });
}

/** How the next hundred suggestions would divide: the tools they lean to, most first, and everything else together. */
export function mixOf(ids: readonly FeatureId[], l: Learnt, now: number, most = 5): { top: { id: FeatureId; n: number }[]; rest: number } {
  const all = ids.map((id) => ({ id, w: liking(l, id, now) ** 3 })), sum = all.reduce((s, x) => s + x.w, 0) || 1;
  // Even is 1 yes to 1.5 no. Only what stands clear of that is a leaning.
  const top = all.filter((x) => x.w > 0.43 ** 3).sort((a, b) => b.w - a.w).slice(0, most).map((x) => ({ id: x.id, n: Math.round((x.w / sum) * 100) })).filter((x) => x.n > 0);
  return { top, rest: Math.max(0, 100 - top.reduce((s, x) => s + x.n, 0)) };
}
