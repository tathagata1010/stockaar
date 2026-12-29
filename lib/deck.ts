// Today's cards: a few things worth knowing, most of them asked as a guess first. The pool is the
// same for everyone (lib/deck-data.ts). Which card comes next is decided in the visitor's browser,
// after every answer, from what this device has learnt.
import type { Ink } from "./dots";
import type { FeatureId } from "./journeys";
import { dayOf, dice, draw, known, knownInAll, liking, momentOf, type Learnt, type Moment } from "./learner";

export type Bar = { n: number; big: string; small: string; ink: Ink };
export type Play =
  /** Slide until you think you have it. `truth` of `of` are lit. */
  | { kind: "share"; of: number; truth: number; yes: string; no: string }
  /** One of two. The bars are what comes up behind the answer. */
  | { kind: "pick"; options: [string, string]; faces?: [string, string]; right: 0 | 1; bars: Bar[] }
  /** Nothing to guess: a picture and a sentence. */
  | { kind: "read"; bars?: Bar[]; line?: number[]; began?: string; face?: string };
export type Card = {
  id: string;
  /** The tool it comes from and leads to. This is what is learnt about. */
  to: FeatureId;
  ask: string;
  play: Play;
  /** Said once it is answered. */
  says: string;
  href: string;
  open: string;
  /** Companies it is about, and their line of work. */
  s?: string[]; sec?: string;
};
export type Dealt = { card: Card; why: string | null };

export const HAND = 8;
/** What a first visit opens with, one of each, until something is known. */
const OPENERS: FeatureId[] = ["market", "results", "calculators", "funds", "investors", "concalls", "flows", "materials"];

/** What this person looks at, as weights by company, and the lines of work those add up to. */
export type Lean = { s: ReadonlyMap<string, number>; sec: ReadonlyMap<string, number>; name: (s: string) => string };
export const NO_LEAN: Lean = { s: new Map(), sec: new Map(), name: (s) => s };

const WHEN: Record<Moment, string> = { 0: "You often open these before the market opens", 1: "You often open these while the market is open", 2: "You often open these after the market closes", 3: "You often open these at weekends" };

/** The next card for this person, given those already shown today. */
export function nextCard(pool: Card[], l: Learnt, lean: Lean, shown: readonly string[], now: number): Dealt | null {
  const gone = new Set([...shown, ...l.met]), before = shown.map((id) => pool.find((c) => c.id === id)).filter((c): c is Card => !!c), last = before.at(-1), at = shown.length;
  // Cards met in the past fortnight come back only when there is nothing else.
  let left = pool.filter((c) => !gone.has(c.id) && l.say[c.to] !== -1);
  if (!left.length) left = pool.filter((c) => !shown.includes(c.id) && l.say[c.to] !== -1);
  if (!left.length) return null;
  const roll = dice(`${dayOf(now)}-${at}`), tools = [...new Set(left.map((c) => c.to))], moment = momentOf(now), cold = !l.on || (knownInAll(l, now) < 1.5 && !Object.keys(l.say).length);
  const used = (id: FeatureId) => before.filter((c) => c.to === id).length;
  const fresh = tools.filter((id) => known(l, id, now) < 0.3);
  // The fourth card is always from somewhere they have not been, or the app would only ever repeat them.
  const reach = l.on && !cold && at % HAND === 3 && fresh.length ? new Set(fresh) : null;
  const worth = new Map(tools.map((id) => {
    const base = cold ? 1 - (OPENERS.includes(id) ? OPENERS.indexOf(id) : 20) * 0.04 : 0.55 * liking(l, id, now) + 0.45 * draw(l, id, now, roll);
    // The rest make way after one, a favourite only slowly, and nothing comes twice running if it can be helped.
    return [id, base * (cold ? 0.3 : Math.min(0.95, 0.45 + 0.6 * liking(l, id, now))) ** used(id) * (last?.to === id ? 0.35 : 1)];
  }));
  const close = (c: Card) => Math.min(0.4, (c.s ?? []).reduce((n, s) => n + (lean.s.get(s) ?? 0), 0) * 0.15) + Math.min(0.12, (c.sec ? lean.sec.get(c.sec) ?? 0 : 0) * 0.03);
  const score = (c: Card) => worth.get(c.to)! + close(c) + (c.play.kind === "read" ? (at === 0 ? -1 : last?.play.kind === "read" ? -0.4 : -0.06) : 0) + (last?.play.kind === c.play.kind ? -0.08 : 0) + roll() * 0.05;
  const from = reach ? left.filter((c) => reach.has(c.to)) : left, best = from.map((card) => ({ card, n: score(card) })).reduce((a, b) => (b.n > a.n ? b : a)).card;
  const own = best.s?.find((s) => (lean.s.get(s) ?? 0) > 0.5), arm = l.arms[best.to];
  const why = !l.on ? null : own ? `You have looked at ${lean.name(own)}` : l.say[best.to] === 1 ? "You asked for more of these" : arm && arm.m[moment * 2] >= 1.5 ? WHEN[moment] : reach ? "Something new for you" : null;
  return { card: best, why };
}

/** How near a guess came. Out of a hundred, ten either way is close. */
export function judged(play: Play, guess: number): { right: boolean; says: string } | null {
  if (play.kind === "read") return null;
  if (play.kind === "pick") return guess === play.right ? { right: true, says: "Right" } : { right: false, says: "Not this time" };
  const off = Math.abs(guess - play.truth) / play.of;
  return off === 0 ? { right: true, says: "Exactly right" } : off <= 0.05 ? { right: true, says: "Very close" } : off <= 0.1 ? { right: true, says: "Close" } : { right: false, says: guess > play.truth ? "Fewer than you thought" : "More than you thought" };
}
