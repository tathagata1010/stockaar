// How good the latest quarter was, graded from the reported figures by a fixed rule.
// StockScans has a grade like this; ours says exactly how it was worked out.
import type { Fundamentals } from "./fundamentals";

export type Quality = "excellent" | "strong" | "average" | "weak" | "poor";

export const QUALITIES: { value: Quality; label: string; means: string }[] = [
  { value: "excellent", label: "Excellent", means: "Sales up 15% or more and profit up 20% or more on a year ago" },
  { value: "strong", label: "Strong", means: "Sales up 8% or more and profit up 10% or more" },
  { value: "average", label: "Average", means: "Sales and profit not falling, but growing slowly" },
  { value: "weak", label: "Weak", means: "Sales or profit fell" },
  { value: "poor", label: "Poor", means: "Sales and profit both fell more than 10%, or a loss" },
];

/** From the latest quarter against the same quarter a year earlier. Null without both figures. */
export function resultQuality(f: Pick<Fundamentals, "revenueGrowth" | "earningsGrowth" | "quarters"> | null | undefined): Quality | null {
  const sales = f?.revenueGrowth;
  const profit = f?.earningsGrowth;
  if (typeof sales !== "number" || typeof profit !== "number") return null;
  const latest = f?.quarters?.at(-1);
  if ((latest && latest.profit < 0) || (sales < -0.1 && profit < -0.1)) return "poor";
  if (sales < 0 || profit < 0) return "weak";
  if (sales >= 0.15 && profit >= 0.2) return "excellent";
  if (sales >= 0.08 && profit >= 0.1) return "strong";
  return "average";
}
