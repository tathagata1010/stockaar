"use client";

const OPEN = "stockaar:search";
/** Opens the search in the header from anywhere. Call it inside the tap itself, or an iPhone keeps its keyboard down. */
export const openSearch = () => window.dispatchEvent(new Event(OPEN));
export function onOpenSearch(open: () => void): () => void {
  window.addEventListener(OPEN, open);
  return () => window.removeEventListener(OPEN, open);
}
