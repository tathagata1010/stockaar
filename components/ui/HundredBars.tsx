import { StockLogo } from "@/components/StockLogo";

/** What ₹100 in each became: two or more bars, the longer one is the better. */
export function HundredBars({ rows, stacked = false }: { rows: { name: string; symbol?: string; now: number | null }[]; /** Long names on a line of their own. */ stacked?: boolean }) {
  const most = Math.max(100, ...rows.map((r) => r.now ?? 0)), best = Math.max(...rows.map((r) => r.now ?? 0));
  return (
    <span className="block space-y-2">
      {rows.map((r, i) => (
        <span key={r.name} className={`grid items-center gap-x-2.5 gap-y-1 text-sm ${stacked ? "grid-cols-[minmax(0,1fr)_3.25rem]" : "grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_3.25rem]"}`}>
          <span className={`flex min-w-0 items-center gap-2 ${stacked ? "col-span-2" : ""}`}>{r.symbol && <StockLogo symbol={r.symbol} size="xs" />}<span className="truncate font-medium">{r.name}</span></span>
          <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-bg-2">{r.now !== null && <span className={`bar-in block h-full rounded-full ${r.now === best ? "bg-d1" : "bg-border-strong"}`} style={{ width: `${(r.now / most) * 100}%`, ["--i" as string]: i }} />}</span>
          <span className={`text-right tabular-nums ${r.now === best ? "font-semibold" : "t-mid"}`}>{r.now === null ? "" : `₹${Math.round(r.now).toLocaleString("en-IN")}`}</span>
        </span>
      ))}
    </span>
  );
}
