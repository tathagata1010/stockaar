import type { Fundamentals } from "@/lib/fundamentals";
import type { Quote } from "@/lib/upstox";
import type { YearRange } from "@/lib/year-range";
import { RangeMark } from "@/components/charts/Compare";
import { formatCompactINR, formatINR } from "@/lib/utils";

/** The figures people look for first, then where today's price stands in the day and the year. */
export function HeroMetrics({ fundamentals: f, quote: q, year, roce }: { fundamentals: Fundamentals | null; quote: Quote | null; year: YearRange | null; roce?: number | null }) {
  const show = (v: number | null | undefined, format: (n: number) => string) => (typeof v === "number" && Number.isFinite(v) ? format(v) : "—");
  const whole = (n: number) => (n < 100 ? formatINR(n) : formatINR(Math.round(n)).replace(/\.00$/, ""));
  const items: [string, string, string][] = [
    ["Market cap", show(f?.marketCap, formatCompactINR), "What the whole company is worth at this price"],
    ["P/E", show(f?.trailingPE, (n) => n.toFixed(1)), "Rupees paid for each ₹1 of yearly profit"],
    ["Dividend yield", show(f?.dividendYield, (n) => `${(n * 100).toFixed(2)}%`), "Dividends of the past year over the price"],
    ["ROE", show(f?.returnOnEquity, (n) => `${(n * 100).toFixed(1)}%`), "Yearly profit on shareholders' money"],
    ["ROCE", show(roce, (n) => `${n.toFixed(1)}%`), "Yearly operating profit on all the money used"],
    ["Previous close", q ? formatINR(q.lastPrice - q.change) : "—", "The last price of the day before"],
  ];
  const range = (name: string, low?: number, high?: number) => q && low && high && high > low && (
    <div>
      <div className="mb-1 text-xs font-medium t-mid">{name}</div>
      <RangeMark low={low} high={high} now={q.lastPrice} format={whole} names={["Low", "", "High"]} />
    </div>
  );
  return (
    <div>
      <dl className="-mx-4 flex gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-x-4 sm:gap-y-3 sm:px-0">
        {items.map(([label, value, help]) => (
          <div key={label} title={help} className="shrink-0">
            <dt className="whitespace-nowrap t-label">{label}</dt>
            <dd className="mt-0.5 whitespace-nowrap font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
        {range("Today", q?.dayLow, q?.dayHigh)}
        {range(year?.since ? "Since the demerger" : "Past year", year?.low, year?.high)}
      </div>
    </div>
  );
}
