import type { Fundamentals } from "./fundamentals";
import type { Sector } from "./nse-symbols";
import type { Technical } from "./technical-universe";

export type Check = { label: string; status: "ok" | "watch" | "none"; detail: string };

const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Plain questions about a company, answered from reported numbers. Describes; never recommends. */
export function companyChecks(f: Fundamentals | null, sector: Sector, t: Technical | null): Check[] {
  const financial = sector === "Banks" || sector === "NBFC" || sector === "Insurance";
  const make = (label: string, v: number | null | undefined, pass: (n: number) => boolean, say: (n: number) => string): Check =>
    ok(v) ? { label, status: pass(v) ? "ok" : "watch", detail: say(v) } : { label, status: "none", detail: "Not reported" };
  const p = (v: number) => `${(v * 100).toFixed(1)}%`;

  const checks: Check[] = [
    make("Is it making a profit?", f?.profitMargin, (n) => n > 0,
      (n) => (n > 0 ? `Keeps ${p(n)} of sales as profit` : `Loses ${p(-n)} of sales`)),
    make("Are sales growing?", f?.revenueGrowth, (n) => n > 0, (n) => `${n >= 0 ? "Up" : "Down"} ${p(Math.abs(n))} in a year`),
    make("Is profit growing?", f?.earningsGrowth, (n) => n > 0, (n) => `${n >= 0 ? "Up" : "Down"} ${p(Math.abs(n))} in a year`),
    make("Does it earn well on its capital?", f?.returnOnEquity, (n) => n >= 0.15, (n) => `Return on equity ${p(n)}; 15% is the bar here`),
    financial
      ? { label: "Is debt under control?", status: "none", detail: "Not comparable for lenders and insurers" }
      : make("Is debt under control?", f?.debtToEquity, (n) => n <= 100, (n) => `Debt is ${n.toFixed(0)}% of equity; 100% is the bar here`),
    ok(f?.trailingEps) && f!.trailingEps! <= 0
      ? { label: "Is the P/E within a usual range?", status: "watch", detail: "No P/E, because it has no profit" }
      : make("Is the P/E within a usual range?", f?.trailingPE, (n) => n > 0 && n <= 40, (n) => `P/E ${n.toFixed(1)}; 40 is the bar here`),
    make("Is the price above its long-term average?", t && ok(t.sma200) ? (t.close / t.sma200 - 1) * 100 : null, (n) => n >= 0,
      (n) => `${Math.abs(n).toFixed(1)}% ${n >= 0 ? "above" : "below"} the 200-day average`),
    make("Is it close to its one-year high?", t?.gapFromHigh, (n) => n <= 25, (n) => `${n.toFixed(1)}% below; 25% is the bar here`),
  ];
  return checks;
}
