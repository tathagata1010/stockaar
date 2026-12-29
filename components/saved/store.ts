"use client";

// Companies followed without an account. They live in this browser's own storage and nowhere else.
import { useSyncExternalStore } from "react";
import { add, drop, MOST, noted, parseKept, priced, type Kept } from "@/lib/saved";
import type { Facts } from "@/lib/taste";
import { tickNow } from "@/lib/live";

const KEY = "stockaar:saved:v1", NONE: Kept[] = [];
const watchers = new Set<() => void>();
let text: string | null | undefined, now: Kept[] = NONE;

export function readKept(): Kept[] {
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage is off */ }
  if (saved !== text) { text = saved; now = saved ? parseKept(saved) : NONE; }
  return now;
}
function change(work: (list: Kept[]) => Kept[]): boolean {
  const was = readKept(), next = work(was);
  if (next === was) return false;
  now = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); text = localStorage.getItem(KEY); } catch { /* it lasts until the page is left */ }
  watchers.forEach((tell) => tell());
  return true;
}
function watch(tell: () => void) {
  watchers.add(tell);
  const other = (e: StorageEvent) => { if (e.key === KEY) tell(); };
  window.addEventListener("storage", other);
  return () => { watchers.delete(tell); window.removeEventListener("storage", other); };
}
/** Null until the browser has been asked. */
export const useKept = (): Kept[] | null => useSyncExternalStore(watch, readKept, () => null);

/** False when there is no room. The price is noted as soon as it is known, so that "since you saved it" has a start. */
export function keepIt(s: string, x: "NSE" | "BSE" = "NSE"): boolean {
  if (readKept().length >= MOST) return readKept().some((k) => k.s === s);
  const p = x === "NSE" ? tickNow(s)?.[0] ?? null : null;
  change((l) => add(l, { s, x, p, at: Date.now() }));
  if (p === null) void fetch(`/api/quotes?symbols=${encodeURIComponent(`${x}:${s}`)}`).then((r) => (r.ok ? r.json() : null)).then((b) => { const q = b?.data?.[0]?.lastPrice; if (q > 0) change((l) => priced(l, s, q)); }).catch(() => undefined);
  return true;
}
/** Takes one off, and hands back a way to put it where it was. */
export function letGo(s: string): () => void {
  const was = readKept();
  change((l) => drop(l, s));
  return () => void change(() => was);
}
export const noteQuarters = (f: Facts) => change((l) => noted(l, f));
export const letAllGo = () => change((l) => (l.length ? [] : l));
