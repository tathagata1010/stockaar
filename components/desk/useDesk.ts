"use client";

import { useEffect, useState } from "react";
import type { Desk } from "@/lib/desk";
import { keepDesk, type Kept } from "@/lib/desk-since";

const KEPT = "stockaar:desk:v1";
export const today = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

let asked: Promise<Desk | null> | null = null;
let kept: Kept | null = null;
const load = () => (asked ??= fetch("/api/desk").then((r) => (r.ok ? r.json() : null)).then((b) => (b?.data as Desk) ?? null).catch(() => null).then((d) => {
  if (!d) { asked = null; return d; }
  try { kept = keepDesk(JSON.parse(localStorage.getItem(KEPT) ?? "null"), d, today()); localStorage.setItem(KEPT, JSON.stringify(kept)); } catch { /* storage is off */ }
  return d;
}));

/** What the desk said on the last day this person opened it. Filled once `useDesk` has an answer. */
export const lastDesk = () => kept;

/** Today's reading from each tool. Undefined while it loads, null when it could not. `regulars` asks for nothing on a first visit, and nothing is asked until `ready`. */
export function useDesk(regulars = false, ready = true): Desk | null | undefined {
  const [desk, setDesk] = useState<Desk | null | undefined>();
  useEffect(() => {
    if (!ready || (regulars && !document.documentElement.hasAttribute("data-known"))) return;
    let on = true;
    load().then((d) => on && setDesk(d));
    return () => { on = false; };
  }, [regulars, ready]);
  return desk;
}
