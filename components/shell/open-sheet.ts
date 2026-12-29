"use client";

import type { JobId } from "@/components/nav-items";

/** What rises from the bar at the foot of a phone: every tool, or what belongs to the person. */
export type SheetAsk = { which: "explore"; job?: JobId } | { which: "you" };
const OPEN = "stockaar:sheet";
const ask = (detail: SheetAsk) => window.dispatchEvent(new CustomEvent(OPEN, { detail }));
/** Opens Explore from anywhere, on one job if given. */
export const openExplore = (job?: JobId) => ask({ which: "explore", job });
export function onOpenSheet(open: (what: SheetAsk) => void): () => void {
  const on = (e: Event) => open((e as CustomEvent<SheetAsk>).detail);
  window.addEventListener(OPEN, on);
  return () => window.removeEventListener(OPEN, on);
}
/** The bar with Explore in it is there. On a wide screen the menu is at the top. */
export const hasBar = () => window.innerWidth < 1024;
