"use client";

// How this person uses the app, kept in this browser and nowhere else: which tools they
// opened, and for how long. The desk on the home page is built from it. No request carries it.
import { FEATURES, featureOf, type FeatureId } from "./journeys";

const TRIED = "stockaar:tried:v1";
const TIME = "stockaar:time:v1";
const DEEP = "stockaar:deeper:v1";
export const USAGE_CHANGED = "stockaar:usage";

export type Use = {
  /** Seconds with the page in front, fading by half every two weeks so the desk follows what someone does now. */
  s: number;
  /** Separate days it was opened on. */
  days: number;
  /** When it was last open. */
  at: number;
};
export type Usage = Partial<Record<FeatureId, Use>>;

const HALF = 14 * 86_400_000;
const read = <T,>(key: string, fallback: T): T => { try { return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback; } catch { return fallback; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off or full */ } };
const fade = (u: Use, now: number) => u.s * 0.5 ** ((now - u.at) / HALF);
const dayOf = (ms: number) => Math.floor((ms + 5.5 * 3_600_000) / 86_400_000);

export const triedSoFar = (): FeatureId[] => { const v = read<FeatureId[]>(TRIED, []); return Array.isArray(v) ? v : []; };

/** Notes that a page was opened. Returns every tool opened so far. */
export function opened(path: string): FeatureId[] {
  const tried = triedSoFar(), here = featureOf(path);
  if (!here || tried.includes(here)) return tried;
  const all = [...tried, here];
  write(TRIED, all);
  return all;
}

/** The suggestions under "Get more from it" someone has opened, by their address. */
export const deeperSoFar = (): string[] => { const v = read<string[]>(DEEP, []); return Array.isArray(v) ? v : []; };
export function wentDeeper(href: string): string[] { const all = [...new Set([...deeperSoFar(), href])]; write(DEEP, all); return all; }

export function readUsage(now = Date.now()): Usage {
  const saved = read<Usage>(TIME, {}), out: Usage = {};
  for (const f of FEATURES) { const u = saved[f.id]; if (u && u.s > 0) out[f.id] = { ...u, s: fade(u, now) }; }
  return out;
}

/** Lets the stylesheet show the home page made for someone who has been here before. app/layout.tsx does the same before the first paint. */
const markKnown = () => document.documentElement.toggleAttribute("data-known", favourites(readUsage()).length > 0);

/** Adds time spent on a tool. */
export function spent(feature: FeatureId, seconds: number, now = Date.now()): void {
  const saved = read<Usage>(TIME, {}), was = saved[feature];
  saved[feature] = { s: Math.round((was ? fade(was, now) : 0) + seconds), days: (was?.days ?? 0) + (was && dayOf(was.at) === dayOf(now) ? 0 : 1), at: now };
  write(TIME, saved);
  markKnown();
}

export function forgetUsage(): void {
  try { localStorage.removeItem(TIME); localStorage.removeItem(TRIED); localStorage.removeItem(DEEP); } catch { /* storage is off */ }
  markKnown();
  window.dispatchEvent(new Event(USAGE_CHANGED));
}

/** A tool counts as someone's own after a minute in total. */
export const SETTLED = 60;
/** The tools used most, first the one with the most time. */
export const favourites = (u: Usage): FeatureId[] =>
  (Object.entries(u) as [FeatureId, Use][]).filter(([, x]) => x.s >= SETTLED).sort((a, b) => b[1].s - a[1].s).map(([id]) => id);

export const timeWords = (s: number): string => (s < 90 ? "about a minute" : s < 3600 ? `${Math.round(s / 60)} minutes` : `${(s / 3600).toFixed(1)} hours`);
