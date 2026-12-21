import { Delta } from "@/components/ui/StockCells";
import { asOfLabel } from "@/lib/scan-data";
import { getTechnicals } from "@/lib/technical-universe";

const PERIODS = [["r1w", "1 week"], ["r1m", "1 month"], ["r3m", "3 months"], ["r6m", "6 months"], ["r1y", "1 year"]] as const;

/** A return means little alone, so each one sits beside the index over the same days. */
export async function ReturnsAgainstNifty({ symbol }: { symbol: string }) {
  const snap = await getTechnicals();
  const t = snap?.rows[symbol];
  if (!snap || !t) return <p className="text-sm t-muted">Returns are still loading. Reload in a few minutes.</p>;
  const rows = PERIODS.map(([key, label]) => ({ label, own: t[key], nifty: snap.nifty[key] }));
  const widest = Math.max(1, ...rows.flatMap((r) => [Math.abs(r.own ?? 0), Math.abs(r.nifty ?? 0)]));
  return (
    <div>
      <ul className="border-t border-border">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-5 border-b border-hairline py-3 text-sm sm:grid-cols-[90px_minmax(0,1fr)_170px]">
            <span className="font-medium">{r.label}</span>
            <span className="space-y-1">
              <Bar name={symbol} value={r.own} widest={widest} tone="bg-brand" />
              <Bar name="Nifty" value={r.nifty} widest={widest} tone="bg-border-strong" />
            </span>
            <span className="col-start-2 mt-1 t-muted sm:col-start-3 sm:mt-0 sm:text-right">
              {r.own === null || r.nifty === null ? "Too new to say" : `${Math.abs(r.own - r.nifty).toFixed(1)} points ${r.own >= r.nifty ? "ahead" : "behind"}`}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 t-caption">Price change over the last 5, 21, 63, 126 and 251 trading days, up to {asOfLabel(snap.asOf)}. Dividends are left out. The chart above counts calendar dates, so its figures differ slightly.</p>
    </div>
  );
}

function Bar({ name, value, widest, tone }: { name: string; value: number | null; widest: number; tone: string }) {
  const size = (Math.abs(value ?? 0) / widest) * 50;
  return (
    <span className="grid grid-cols-[minmax(0,84px)_minmax(0,1fr)_68px] items-center gap-3">
      <span className="truncate text-xs t-muted">{name}</span>
      <span aria-hidden className="relative h-2.5">
        <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
        {value !== null && <span className={`absolute inset-y-0 ${tone}`} style={value >= 0 ? { left: "50%", width: `${size}%` } : { right: "50%", width: `${size}%` }} />}
      </span>
      <Delta value={value} className="text-right" />
    </span>
  );
}
