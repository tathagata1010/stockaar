// Amounts as people say them.
import type { Answer } from "./types";

const fixed = (n: number, places: number) => n.toLocaleString("en-IN", { maximumFractionDigits: places });
/** ₹23,23,391 */
export const rupees = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
/** ₹23.2 lakh */
export function money(n: number): string {
  const v = Math.abs(n), sign = n < 0 ? "-" : "";
  if (v >= 9_995_000) return `${sign}₹${fixed(v / 1e7, v >= 1e9 ? 0 : v >= 1e8 ? 1 : 2)} crore`;
  if (v >= 99_950) return `${sign}₹${fixed(v / 1e5, v >= 1e6 ? 1 : 2)} lakh`;
  return rupees(n);
}
export const pct = (n: number, places = 1) => `${fixed(n, places)}%`;
export const times = (n: number) => `${fixed(n, n >= 10 ? 0 : 1)} times`;
/** 2 years 5 months */
export function span(months: number): string {
  const m = Math.round(months), y = Math.floor(m / 12), r = m % 12, w = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return [y ? w(y, "year") : "", r || !y ? w(r, "month") : ""].filter(Boolean).join(" ");
}
export const line = (label: string, value: string, strong?: boolean): Answer["lines"][number] => ({ label, value, ...(strong && { strong }) });
export const error = (says: string) => ({ error: says });
