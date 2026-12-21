import type { Fundamentals } from "@/lib/fundamentals";
import type { Quote } from "@/lib/upstox";
import { formatCompactINR, formatINR } from "@/lib/utils";

export function HeroMetrics({ fundamentals: f, quote: q, roce }: { fundamentals: Fundamentals | null; quote: Quote | null; roce?: number | null }) {
  const show = (v: number | null | undefined, format: (n: number) => string) => (typeof v === "number" && Number.isFinite(v) ? format(v) : "—");
  const whole = (n: number) => formatINR(Math.round(n)).replace(/\.00$/, "");
  const range = (lo?: number, hi?: number) => (lo && hi ? `${whole(lo)} – ${whole(hi)}` : "—");
  const items = [
    ["Day range", range(q?.dayLow, q?.dayHigh)],
    ["One-year range", range(q?.yearLow ?? f?.yearLow, q?.yearHigh ?? f?.yearHigh)],
    ["Market cap", show(f?.marketCap, formatCompactINR)],
    ["P/E", show(f?.trailingPE, (n) => n.toFixed(1))],
    ["Dividend yield", show(f?.dividendYield, (n) => `${(n * 100).toFixed(2)}%`)],
    ["ROE", show(f?.returnOnEquity, (n) => `${(n * 100).toFixed(1)}%`)],
    ...(typeof roce === "number" ? [["ROCE", `${roce.toFixed(1)}%`]] : []),
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:flex sm:flex-wrap lg:justify-end">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="t-label">{label}</dt>
          <dd className="mt-0.5 whitespace-nowrap text-sm font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
