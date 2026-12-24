import { Panel } from "@/components/ui/Panel";
import type { Fundamentals } from "@/lib/fundamentals";
import { formatCompactINR, formatINR } from "@/lib/utils";
import type { YearRange } from "@/lib/year-range";

/** The figures quoted everywhere, each with what it means. */
export function KeyStats({ f, year }: { f: Fundamentals; year: YearRange | null }) {
  const show = (v: number | undefined | null, format: (n: number) => string) => (typeof v === "number" && Number.isFinite(v) ? format(v) : "—");
  const two = (n: number) => n.toFixed(2), percent = (n: number) => `${(n * 100).toFixed(2)}%`;
  const when = year?.since ? "since the demerger" : "in a year";
  const items: [string, string, string][] = [
    ["Market cap", show(f.marketCap, formatCompactINR), "The whole company at this price"],
    ["P/E", show(f.trailingPE, two), "Price over the past year's profit"],
    ["P/E on next year", show(f.forwardPE, two), "Price over the profit analysts expect"],
    ["Profit per share", show(f.trailingEps, (n) => formatINR(n)), "Past year, also called EPS"],
    ["Price to book", show(f.priceToBook, two), "Price over shareholders' money"],
    ["Dividend yield", show(f.dividendYield, percent), "Past year's dividends over the price"],
    ["Return on equity", show(f.returnOnEquity, percent), "Yearly profit on shareholders' money"],
    ["Beta", show(f.beta, two), "Above 1 it swings more than the market"],
    [`Highest ${when}`, show(year?.high, (n) => formatINR(n)), "The top of its range"],
    [`Lowest ${when}`, show(year?.low, (n) => formatINR(n)), "The bottom of its range"],
  ];
  return (
    <Panel id="fundamentals" title="Key numbers" lead="And what each one means">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
        {items.map(([name, value, means]) => (
          <div key={name}>
            <dt className="t-label">{name}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums leading-6">{value}</dd>
            <dd className="mt-0.5 t-caption">{means}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
