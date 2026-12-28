"use client";

// What someone opens, reads and picks lives in this browser's own storage and nowhere else.
import { useSyncExternalStore } from "react";
import type { Facts } from "@/lib/taste";
import { NOBODY, type You } from "@/lib/you";

const KEY = "stockaar:you:v1", VISITS = "stockaar:visits:v1";
const watchers = new Set<() => void>();
let text: string | null | undefined, now: You = NOBODY;

/** People who were here before this began start with the companies already remembered for "since you last looked". */
function earlier(): You {
  try {
    const v = JSON.parse(localStorage.getItem(VISITS) ?? "null") as Record<string, { price: number; at: number; results?: string; call?: string }> | null;
    return { ...NOBODY, c: Object.fromEntries(Object.entries(v ?? {}).map(([s, x]) => [s, { n: 1, s: 0, t0: x.at, p0: x.price || null, at: x.at, q: x.results?.slice(0, 10), k: x.call?.slice(0, 10) }])) };
  } catch { return NOBODY; }
}
export function readYou(): You {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage is off */ }
  if (saved === text) return now;
  text = saved;
  try { const v = JSON.parse(saved ?? "null") as You | null; now = v?.v === 1 ? { ...NOBODY, ...v } : earlier(); } catch { now = NOBODY; }
  return now;
}
export function change(work: (you: You) => You): void {
  const next = work(readYou());
  if (next === now) return;
  now = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); text = localStorage.getItem(KEY); } catch { /* it lasts until the page is left */ }
  watchers.forEach((tell) => tell());
}
function watch(tell: () => void) {
  watchers.add(tell);
  const other = (e: StorageEvent) => { if (e.key === KEY) tell(); };
  window.addEventListener("storage", other);
  return () => { watchers.delete(tell); window.removeEventListener("storage", other); };
}
/** Null until the browser has been asked. */
export const useYou = (): You | null => useSyncExternalStore(watch, readYou, () => null);
export const forgetYou = () => { try { localStorage.removeItem(VISITS); } catch { /* storage is off */ } change(() => ({ ...NOBODY })); };

let asked: Promise<Facts | null> | null = null, held: Facts | null = null;
/** The shared file, asked for once a visit and only when there is something to match against it. */
export function loadFacts(): Promise<Facts | null> {
  asked ??= fetch("/api/companies").then(async (r) => (r.ok ? ((await r.json()).data as Facts) : null)).catch(() => null).then((f) => { if (!f) asked = null; return (held = f); });
  return asked;
}
export const factsNow = () => held;
