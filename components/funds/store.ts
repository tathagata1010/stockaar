"use client";

// Funds someone follows, and the shared list of all of them. What is followed stays in this browser.
import { useEffect, useState } from "react";
import { widen, type Slim, type SlimFile } from "@/lib/funds/slim";

const KEY = "stockaar:funds:v1", CHANGED = "stockaar:funds";
export function readFollowed(): string[] { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]; return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; } }
export function follow(id: string, on: boolean) {
  const all = readFollowed().filter((x) => x !== id);
  try { localStorage.setItem(KEY, JSON.stringify(on ? [id, ...all].slice(0, 60) : all)); } catch { /* storage is off or full */ }
  window.dispatchEvent(new Event(CHANGED));
}
/** Null until the browser has been read. */
export function useFollowed(): string[] | null {
  const [ids, setIds] = useState<string[] | null>(null);
  useEffect(() => {
    const read = () => setIds(readFollowed());
    read();
    window.addEventListener(CHANGED, read); window.addEventListener("storage", read);
    return () => { window.removeEventListener(CHANGED, read); window.removeEventListener("storage", read); };
  }, []);
  return ids;
}

export type FundList = { day: string; funds: Slim[]; tracks: [key: string, name: string][] };
let kept: Promise<FundList | null> | null = null;
/** Asked for once a visit, by whichever part needs it first. */
export const loadFunds = () => (kept ??= fetch("/api/funds").then((r) => (r.ok ? r.json() : null)).then((b: { data: SlimFile } | null) => (b ? { day: b.data.day, funds: widen(b.data), tracks: b.data.tracks } : null)).catch(() => null).then((d) => { if (!d) kept = null; return d; }));
export function useFunds(wanted = true): FundList | null {
  const [list, setList] = useState<FundList | null>(null);
  useEffect(() => { if (!wanted || list) return; let on = true; loadFunds().then((d) => { if (on) setList(d); }); return () => { on = false; }; }, [wanted, list]);
  return list;
}
/** How well a fund fits what was typed. Every word has to be there. */
export function fits(f: Slim, words: string[]): number {
  const n = f.n.toLowerCase();
  if (!words.every((w) => n.includes(w))) return 0;
  return 1 + (n.startsWith(words[0]) ? 2 : 0) + Math.log10((f.size ?? 1) + 1) / 3 + (n.includes(words.join(" ")) ? 1 : 0);
}
