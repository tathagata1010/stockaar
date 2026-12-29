"use client";

// How the pages look on this device: light or dark, and how large the words are. Kept in this
// browser. lib/theme-script.ts puts both back before a page is drawn, so nothing jumps.
export type Theme = "light" | "dark";
/** Sizes for reading: the usual one, an eighth larger, a quarter larger. */
export const TEXT_SIZES = [{ id: "", label: "Normal" }, { id: "large", label: "Large" }, { id: "largest", label: "Largest" }] as const;
export type TextSize = (typeof TEXT_SIZES)[number]["id"];
export const TEXT_KEY = "stockaar:text";
const keep = (key: string, v: string) => { try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch { /* storage is off */ } };

export const themeNow = (): Theme => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
export function setTheme(next: Theme) {
  document.documentElement.setAttribute("data-theme", next);
  keep("theme", next);
  // The phone's own bar at the top follows. The same two colours as in lib/theme-script.ts.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#101216" : "#f9f8f5");
}
export const textNow = (): TextSize => (document.documentElement.getAttribute("data-text") ?? "") as TextSize;
export function setText(next: TextSize) {
  if (next) document.documentElement.setAttribute("data-text", next); else document.documentElement.removeAttribute("data-text");
  keep(TEXT_KEY, next);
}
