import type { Fundamentals, ReportedPeriod } from "@/lib/fundamentals";
import { Growth } from "@/components/ui/StockCells";
import { cn, formatMoney } from "@/lib/utils";

const quarter = (end: string) => new Date(end).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

/** Sales and profit side by side, for four quarters and four years. */
export function ReportedResults({ f }: { f: Fundamentals }) {
  const quarters = f.quarters ?? [];
  const years = f.years ?? [];
  if (quarters.length < 2 && years.length < 2) return <p className="text-sm t-muted">No past results are available for this company.</p>;
  const pct = (v?: number) => (typeof v === "number" ? v * 100 : null);
  return (
    <div>
      {(f.revenueGrowth !== undefined || f.earningsGrowth !== undefined) && (
        <p className="mb-5 text-sm t-mid">
          Latest quarter against a year ago: sales <Growth value={pct(f.revenueGrowth)} />, profit <Growth value={pct(f.earningsGrowth)} />
        </p>
      )}
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        {quarters.length >= 2 && <Chart title="By quarter" periods={quarters} name={quarter} currency={f.currency} />}
        {years.length >= 2 && <Chart title="By financial year" periods={years} name={(y) => `FY${y.slice(-2)}`} currency={f.currency} />}
      </div>
    </div>
  );
}

function Chart({ title, periods, name, currency }: { title: string; periods: ReportedPeriod[]; name: (end: string) => string; currency?: string }) {
  return (
    <div className="space-y-5">
      <h3 className="t-h3">{title}</h3>
      <Bars label="Sales" periods={periods} value={(p) => p.sales} name={name} currency={currency} />
      <Bars label="Net profit" periods={periods} value={(p) => p.profit} name={name} currency={currency} />
    </div>
  );
}

function Bars({ label, periods, value, name, currency }: { label: string; periods: ReportedPeriod[]; value: (p: ReportedPeriod) => number; name: (end: string) => string; currency?: string }) {
  const top = Math.max(...periods.map((p) => Math.abs(value(p))), 1);
  return (
    <div>
      <div className="t-label">{label}</div>
      <ul className="mt-1.5 space-y-1">
        {periods.map((p, i) => {
          const v = value(p);
          return (
            <li key={p.end} className="grid grid-cols-[52px_minmax(0,1fr)_110px] items-center gap-3 text-sm">
              <span className="t-muted">{name(p.end)}</span>
              <span aria-hidden className="h-4">
                <span className={cn("block h-full", v < 0 ? "bg-danger" : i === periods.length - 1 ? "bg-brand" : "bg-border-strong")} style={{ width: `${Math.max(1, (Math.abs(v) / top) * 100)}%` }} />
              </span>
              <span className={cn("text-right tabular-nums", v < 0 && "text-danger")}>{formatMoney(v, currency)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
