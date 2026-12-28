"use client";

// Holdings live in this browser's own storage and nowhere else.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { NOTHING, type Book, type Saved } from "@/lib/holdings/types";

const KEY = "stockaar:portfolio:v1", HIDE = "stockaar:portfolio:hide";
const watchers = new Set<() => void>();
let text: string | null | undefined, held: Saved = NOTHING;

function read(): Saved {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { /* storage is off */ }
  if (now === text) return held;
  text = now;
  try { const v = JSON.parse(now ?? "null") as Saved | null; held = v?.v === 1 && Array.isArray(v.held) && Array.isArray(v.trades) ? { ...NOTHING, ...v } : NOTHING; } catch { held = NOTHING; }
  return held;
}
/** False when the browser would not keep it. It is still shown until the page is closed. */
export function keep(next: Saved): boolean {
  let kept = true;
  try { if (next === NOTHING) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(next)); text = localStorage.getItem(KEY); } catch { kept = false; }
  held = next;
  watchers.forEach((tell) => tell());
  return kept;
}
function watch(tell: () => void) {
  watchers.add(tell);
  const other = (e: StorageEvent) => { if (e.key === KEY) tell(); };
  window.addEventListener("storage", other);
  return () => { watchers.delete(tell); window.removeEventListener("storage", other); };
}
/** Null until the browser has been asked. */
export const useSaved = (): Saved | null => useSyncExternalStore(watch, read, () => null);
export const hasAny = (s: Saved | null): s is Saved => !!s && s.held.length + s.trades.length > 0;

let asked: Promise<Book | null> | null = null;
/** The shared file, asked for once a visit and only when there is something to match against it. */
export function loadBook(): Promise<Book | null> {
  asked ??= fetch("/api/book").then(async (r) => (r.ok ? ((await r.json()).data as Book) : null)).catch(() => null).then((b) => { if (!b) asked = null; return b; });
  return asked;
}
export function useBook(on: boolean): { book: Book | null | undefined; again: () => void } {
  const [book, setBook] = useState<Book | null | undefined>();
  const again = useCallback(() => { setBook(undefined); void loadBook().then(setBook); }, []);
  useEffect(() => { if (on) again(); }, [on, again]);
  return { book, again };
}

/** Whether amounts are covered up, for looking at this on a train. */
export function useHidden(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem(HIDE) === "1"); } catch { /* shown */ } }, []);
  return [hidden, () => setHidden((h) => { try { localStorage.setItem(HIDE, h ? "0" : "1"); } catch { /* not kept */ } return !h; })];
}
export const today = () => new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);
/** Whole rupees, short from a lakh up. */
export const rupees = (n: number) => { const a = Math.abs(n), s = a >= 1e7 ? `₹${(a / 1e7).toFixed(2)} Cr` : a >= 1e5 ? `₹${(a / 1e5).toFixed(2)} L` : `₹${Math.round(a).toLocaleString("en-IN")}`; return n < 0 && s !== "₹0" ? `-${s}` : s; };
export const signed = (n: number) => (Math.round(n) > 0 ? `+${rupees(n)}` : rupees(n));
