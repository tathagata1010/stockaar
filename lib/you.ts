// What one person has done here, as kept in their own browser: companies opened, sections
// read, tools used. Every page notes a little of it, so this file stays small; what is made
// of it is in lib/you-made.ts. Nothing here talks to a server.
import type { FeatureId } from "./journeys";
import type { Weight } from "./taste";

/** One company they opened: how often, for how long, and what it was the first time. */
export type Seen = { n: number; s: number; t0: number; p0: number | null; at: number; /** Quarter and earnings call on show at the last visit. */ q?: string; k?: string };
export type You = {
  v: 1;
  c: Record<string, Seen>;
  /** Seconds spent on each section of a company's page. */
  read: Record<string, number>;
  /** The tools opened on each day, in order. */
  path: [day: string, tools: FeatureId[]][];
  /** Chosen as interesting, and turned down. */
  pick: string[]; no: string[];
  /** Traits switched on and off by hand. */
  on: string[]; off: string[];
  blind: { day: string; won: string; lost: string }[];
};
export const NOBODY: You = { v: 1, c: {}, read: {}, path: [], pick: [], no: [], on: [], off: [], blind: [] };

const DAY = 86_400_000, HALF = 45 * DAY, AGAIN = 3 * 3_600_000, KEEP = 150, DAYS = 35;
export const dayOf = (ms: number) => new Date(ms + 19_800_000).toISOString().slice(0, 10);

/** A company's page was opened. A reload a little later is not another visit. */
export function noteOpen(you: You, s: string, now: number, about: { price?: number; q?: string; k?: string }): You {
  const was = you.c[s], fresh = !was || now - was.at > AGAIN;
  const next: Seen = was ? { ...was, n: was.n + Number(fresh), at: now, p0: was.p0 ?? about.price ?? null } : { n: 1, s: 0, t0: now, p0: about.price ?? null, at: now };
  if (about.q) next.q = about.q;
  if (about.k) next.k = about.k.slice(0, 10);
  const c = { ...you.c, [s]: next };
  // The ones not looked at for longest make room.
  return { ...you, c: Object.keys(c).length > KEEP ? Object.fromEntries(Object.entries(c).sort((a, b) => b[1].at - a[1].at).slice(0, KEEP)) : c };
}
export function noteTime(you: You, s: string, section: string | null, seconds: number): You {
  const was = you.c[s];
  return { ...you, c: was ? { ...you.c, [s]: { ...was, s: was.s + seconds } } : you.c, read: section ? { ...you.read, [section]: (you.read[section] ?? 0) + seconds } : you.read };
}
export function noteTool(you: You, tool: FeatureId, now: number): You {
  const day = dayOf(now), last = you.path.at(-1);
  if (last?.[0] === day) return last[1].includes(tool) ? you : { ...you, path: [...you.path.slice(0, -1), [day, [...last[1], tool]]] };
  return { ...you, path: [...you.path, [day, [tool]] as You["path"][number]].slice(-DAYS) };
}

/** How much each company counts. Coming back and staying count for more, and interest fades by half in 45 days. */
export function likedOf(you: You, held: string[], now: number): Weight[] {
  const w = new Map<string, number>(), add = (s: string, x: number) => w.set(s, (w.get(s) ?? 0) + x);
  for (const [s, x] of Object.entries(you.c)) add(s, Math.min(3, 0.8 + 0.4 * x.n + x.s / 150) * 0.5 ** (Math.max(0, now - x.at) / HALF));
  for (const s of you.pick) add(s, 2);
  for (const s of held) add(s, 1.5);
  for (const b of you.blind) add(b.won, 1.2);
  for (const s of you.no) w.delete(s);
  return [...w].map(([s, x]) => ({ s, w: x }));
}
export const againstOf = (you: You): Weight[] => [...you.no.map((s) => ({ s, w: 0.6 })), ...you.blind.map((b) => ({ s: b.lost, w: 0.5 }))];
/** Companies that are no news to them. */
export const knownTo = (you: You, held: string[]): Set<string> => new Set([...Object.keys(you.c), ...you.pick, ...held, ...you.no]);
