"use client";

// What the app has learnt about this person, in this browser's own storage and nowhere else.
// Read and changed only here. No request carries any of it.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Card } from "@/lib/deck";
import { NEW, type Learnt } from "@/lib/learner";

const KEY = "stockaar:learnt:v1";
const watchers = new Set<() => void>();
let text: string | null | undefined, now: Learnt = NEW;

export function readLearnt(): Learnt {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { return now; }
  if (saved === text) return now;
  text = saved;
  try { const v = JSON.parse(saved ?? "null") as Learnt | null; now = v?.v === 1 ? { ...NEW, ...v } : NEW; } catch { now = NEW; }
  return now;
}
export function learn(work: (l: Learnt) => Learnt): Learnt {
  const next = work(readLearnt());
  if (next === now) return now;
  now = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); text = localStorage.getItem(KEY); } catch { /* it lasts until the page is left */ }
  watchers.forEach((tell) => tell());
  return next;
}
export function forgetLearnt() { learn((l) => ({ ...NEW, on: l.on })); }

function watch(tell: () => void) {
  watchers.add(tell);
  const other = (e: StorageEvent) => { if (e.key === KEY) tell(); };
  window.addEventListener("storage", other);
  return () => { watchers.delete(tell); window.removeEventListener("storage", other); };
}
/** Null until the browser has been asked. */
export const useLearnt = (): Learnt | null => useSyncExternalStore(watch, readLearnt, () => null);
/** As it was when the page opened, so that what someone is reading does not reorder itself. */
export function useLearntOnce(): Learnt | null {
  const [l, set] = useState<Learnt | null>(null);
  useEffect(() => set(readLearnt()), []);
  return l;
}

let asked: Promise<Card[] | null> | null = null;
/** Today's pool, asked for once a visit. */
export function loadPool(): Promise<Card[] | null> {
  asked ??= fetch("/api/today").then(async (r) => (r.ok ? ((await r.json()).data as Card[]) : null)).catch(() => null).then((p) => { if (!p?.length) asked = null; return p?.length ? p : null; });
  return asked;
}
