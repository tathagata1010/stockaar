import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** "text-mini" is a size of ours. Untold, the merger takes it for a colour and drops it beside a real one. */
const twMerge = extendTailwindMerge({ extend: { classGroups: { "font-size": [{ text: ["mini"] }] } } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Dynamic route params can arrive percent-encoded, so M&M shows up as M%26M. */
export function symbolParam(raw: string): string {
  try {
    return decodeURIComponent(raw).toUpperCase();
  } catch {
    return raw.toUpperCase();
  }
}

export function formatINR(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

export function formatPct(n: number): string {
  if (!isFinite(n)) return "—";
  // Nothing is "-0.00%": a move too small to show is no move.
  const v = Math.abs(n) < 0.005 ? 0 : n;
  return `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
}

export function formatCompactINR(n: number): string {
  if (!isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e12) return `₹${(n / 1e12).toFixed(2)} lakh Cr`;
  if (abs >= 1e7) return `₹${(n / 1e7).toLocaleString("en-IN", { maximumFractionDigits: abs >= 1e9 ? 0 : 2 })} Cr`;
  if (abs >= 1e5) return `₹${(n / 1e5).toFixed(2)} L`;
  return formatINR(n);
}

/** Company figures in their reporting currency. Most are rupees; a few exporters report dollars. */
export function formatMoney(n: number, currency = "INR"): string {
  if (currency === "INR") return formatCompactINR(n);
  const abs = Math.abs(n);
  const [v, unit] = abs >= 1e9 ? [n / 1e9, " bn"] : [n / 1e6, " m"];
  return `${currency === "USD" ? "US$" : `${currency} `}${v.toFixed(v >= 100 ? 0 : 1)}${unit}`;
}

export function formatNumber(n: number, digits = 2): string {
  if (!isFinite(n)) return "—";
  return n.toFixed(digits);
}

/** The answer, or null when it takes longer than a page should wait. The work itself carries on, so the next visitor finds it ready. */
export async function soon<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => { timer = setTimeout(() => done(null), ms); });
  return Promise.race([work.catch(() => null), late]).finally(() => clearTimeout(timer));
}

/** A name as it stands in an address: "Gaudium IVF & Women Health" is gaudium-ivf-and-women-health. */
export const slugOf = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
