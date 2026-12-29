"use client";

// The last sums someone worked out, kept in this browser so they can pick one up again.
// They hold salaries and savings, so they never leave the device: not even in the address,
// where the figures sit behind a "#", which browsers do not send.
const KEY = "stockaar:calcs:v1";
export type Sum = { id: string; /** What to put behind the "#" to open it again. */ q: string; says: string; at: number };

export function readSums(): Sum[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Sum[]; return Array.isArray(v) ? v.filter((s) => typeof s?.id === "string" && typeof s.says === "string") : []; } catch { return []; }
}
export function keepSum(sum: Sum) { try { localStorage.setItem(KEY, JSON.stringify([sum, ...readSums().filter((s) => s.id !== sum.id)].slice(0, 12))); } catch { /* storage is off or full */ } }
export function forgetSums() { try { localStorage.removeItem(KEY); } catch { /* storage is off */ } }
