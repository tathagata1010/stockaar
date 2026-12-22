// Facts worked out before they reach a language model. Models misread raw figures
// (a debt-to-equity of "7" read as seven times) and do sums badly (a price 27% below its
// high called "6% below"), so they get finished sentences instead.
import type { Fundamentals } from "@/lib/fundamentals";

type Price = { lastPrice?: number; yearHigh?: number; yearLow?: number } | null | undefined;

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Q2 FY27" for a quarter ending in September 2026. India's financial year starts in April. */
export function quarterName(end: Date): string {
  const m = end.getUTCMonth() + 1;
  const fy = (m >= 4 ? end.getUTCFullYear() + 1 : end.getUTCFullYear()) % 100;
  const q = m >= 4 && m <= 6 ? 1 : m >= 7 && m <= 9 ? 2 : m >= 10 ? 3 : 4;
  return `Q${q} FY${String(fy).padStart(2, "0")}`;
}

const monthYear = (d: Date) => `${MONTH[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const pct = (v: number) => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}%`;

export function priceFact(q: Price, f: Fundamentals | null | undefined): string | null {
  const price = q?.lastPrice;
  const high = q?.yearHigh ?? f?.yearHigh;
  const low = q?.yearLow ?? f?.yearLow;
  if (!price || !high || !low || high <= low) return null;
  const below = (1 - price / high) * 100;
  const above = (price / low - 1) * 100;
  const place = (price - low) / (high - low);
  const where = place >= 0.9 ? "close to its 52-week high" : place <= 0.1 ? "close to its 52-week low" : place >= 0.6 ? "in the upper part of its 52-week range" : place <= 0.4 ? "in the lower part of its 52-week range" : "in the middle of its 52-week range";
  return `The price of ₹${Math.round(price).toLocaleString("en-IN")} is ${where}: ${pct(below)} below the high of ₹${Math.round(high).toLocaleString("en-IN")} and ${pct(above)} above the low of ₹${Math.round(low).toLocaleString("en-IN")}.`;
}

export function debtFact(f: Fundamentals | null | undefined, lender: boolean): string | null {
  const de = f?.debtToEquity;
  if (lender) return "Borrowing is this company's business, so its debt is not compared with its equity.";
  if (typeof de !== "number" || !Number.isFinite(de)) return null;
  const level = de < 50 ? "low" : de <= 150 ? "moderate" : "high";
  return `It owes ₹${Math.round(de)} for every ₹100 of shareholders' money, which is ${level}.`;
}

/** Which results the growth figures describe, and which come next. */
export function resultsFact(f: Fundamentals | null | undefined, now = Date.now()): string | null {
  const growth = typeof f?.revenueGrowth === "number" && typeof f?.earningsGrowth === "number"
    ? `Against the same quarter a year earlier, sales ${f.revenueGrowth >= 0 ? "rose" : "fell"} ${pct(f.revenueGrowth * 100)} and profit ${f.earningsGrowth >= 0 ? "rose" : "fell"} ${pct(f.earningsGrowth * 100)}.`
    : "";
  const date = f?.earningsDate && f.earningsDate > now ? new Date(f.earningsDate).toISOString().slice(0, 10) : "";
  const latest = f?.quarters?.at(-1)?.end;
  // Without the quarter's date, say what is known and name no period.
  if (!latest) return [growth && `In the latest quarter: ${growth.charAt(0).toLowerCase()}${growth.slice(1)}`, date && `The next results are expected around ${date}.`].filter(Boolean).join(" ") || null;
  const end = new Date(latest);
  const next = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 4, 0));
  return `The latest results are for the quarter that ended in ${monthYear(end)} (${quarterName(end)}).${growth ? ` ${growth}` : ""} The next results will be for the quarter ending ${monthYear(next)} (${quarterName(next)})${date ? `, expected around ${date}` : ""}.`;
}

/** Everything above, one fact per line, for the top of a prompt. */
export function plainFacts(q: Price, f: Fundamentals | null | undefined, lender: boolean): string {
  return [priceFact(q, f), debtFact(f, lender), resultsFact(f)].filter(Boolean).map((s) => `- ${s}`).join("\n");
}

/** Added to every prompt that writes about a stock. */
export const FACT_RULES = "Use the worked-out facts as given; do not redo their arithmetic. Every number you write must appear in the data or headlines you are given: never add figures from memory, such as a profit in crore, a margin or a ratio you were not given. Never name a quarter, financial year or date that is not in them or in the headlines.";
