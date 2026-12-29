"use client";

// Keeps every price on the page current from one shared file (app/api/pulse). Nothing is asked
// for unless a price is on screen, the tab is in front and the market has something new to say.
import { useSyncExternalStore } from "react";
import { isMarketOpen } from "./constants";
import type { Pulse, Tick } from "./pulse";

const EVERY = 60_000, FIRST = 1_500;
/** Prices run up to 15 minutes behind, so the last ones of the day arrive after the close. */
const SETTLING = 40 * 60_000;

let pulse: Pulse | null = null, timer: ReturnType<typeof setTimeout> | undefined, asked = 0;
const watchers = new Set<() => void>(), quiet = new Set<() => void>();
const moving = () => isMarketOpen() || isMarketOpen(new Date(Date.now() - SETTLING));
const sparing = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Takes in a new file. A price that has not changed keeps its place in memory, so nothing redraws for it. */
export function takePulse(next: Pulse) {
  if (pulse) for (const group of ["indices", "stocks"] as const) for (const key in next[group]) {
    const was = pulse[group][key], is = next[group][key];
    if (was && was[0] === is[0] && was[1] === is[1]) next[group][key] = was;
  }
  pulse = next;
  watchers.forEach((tell) => tell());
  quiet.forEach((tell) => tell());
}

async function ask() {
  clearTimeout(timer);
  if (document.visibilityState === "visible" && moving() && !sparing()) {
    asked = Date.now();
    try {
      const res = await fetch("/api/pulse"), next = res.ok ? ((await res.json()).data as Pulse | undefined) : undefined;
      if (next && next.at > (pulse?.at ?? 0)) takePulse(next);
    } catch { /* The prices already shown stay. */ }
  }
  clearTimeout(timer);
  if (watchers.size) timer = setTimeout(ask, EVERY);
}
const back = () => { if (document.visibilityState === "visible" && Date.now() - asked > EVERY) void ask(); };

function watch(tell: () => void) {
  watchers.add(tell);
  if (watchers.size === 1) {
    // After an hour away, what the server just sent is newer than what is held here.
    if (pulse && moving() && Date.now() - pulse.at > 5 * EVERY) pulse = null;
    timer = setTimeout(ask, Math.max(FIRST, asked + EVERY - Date.now()));
    document.addEventListener("visibilitychange", back);
  }
  return () => {
    watchers.delete(tell);
    if (!watchers.size) { clearTimeout(timer); document.removeEventListener("visibilitychange", back); }
  };
}

const overhear = (tell: () => void) => { quiet.add(tell); return () => { quiet.delete(tell); }; };
/** For a page whose own prices come from last night's file: the last traded ones, asked for once even when the market is closed. */
export const needPulse = () => (pulse ? Promise.resolve() : freshPulse());
/** The latest there is, because somebody asked for it. */
export async function freshPulse() {
  try { const r = await fetch("/api/pulse"), next = r.ok ? ((await r.json()).data as Pulse | undefined) : undefined; if (next && next.at >= (pulse?.at ?? 0)) takePulse(next); } catch { /* The prices already shown stay. */ }
}
const nothing = () => null;
/** Everything at once, or null until the first file has arrived. */
export const usePulse = () => useSyncExternalStore(watch, () => pulse, nothing);
/** One company's price and move. Null means: show what the server sent. */
export const useTick = (symbol: string): Tick | null => useSyncExternalStore(watch, () => pulse?.stocks[symbol] ?? null, nothing);
export const useIndexTick = (slug: string): Tick | null => useSyncExternalStore(watch, () => pulse?.indices[slug] ?? null, nothing);
/** The same, for something that is on every page: it shows what others on the page asked for, and never asks itself. */
export const useIndexSeen = (slug: string): Tick | null => useSyncExternalStore(overhear, () => pulse?.indices[slug] ?? null, nothing);
/** The latest without following it, for work done on a click such as sorting. */
export const tickNow = (symbol: string): Tick | null => pulse?.stocks[symbol] ?? null;
