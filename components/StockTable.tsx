import Link from "next/link";
import { LiveDelta, LivePrice } from "@/components/anim/Live";
import { formatCompactINR } from "@/lib/utils";
import type { UniverseRow } from "@/lib/universe";
import { StockLogo } from "./StockLogo";
import { ScorePill, SignalChip } from "./ui/StockCells";

export function StockTable({
  rows,
  showSignal = false,
  showScore = false,
  showSector = false,
  emptyText = "No stocks match.",
}: {
  rows: UniverseRow[];
  showSignal?: boolean;
  showScore?: boolean;
  showSector?: boolean;
  emptyText?: string;
}) {
  if (rows.length === 0) return <p className="card p-5 text-sm t-muted">{emptyText}</p>;
  return (
    <div className="overflow-x-auto card">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Company</th>
            {showSector && <th scope="col">Sector</th>}
            <th scope="col">Price</th>
            <th scope="col">Day</th>
            <th scope="col">One-year range</th>
            <th scope="col">P/E</th>
            <th scope="col">Market cap</th>
            {showScore && <th scope="col">Score</th>}
            {showSignal && <th scope="col">Signal</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pe = r.fundamentals?.trailingPE;
            const mc = r.fundamentals?.marketCap;
            return (
              <tr key={r.entry.symbol}>
                <td>
                  <Link prefetch={false} href={`/stock/${r.entry.symbol}`} className="flex w-36 items-center gap-2.5 hover:underline sm:w-60">
                    <StockLogo symbol={r.entry.symbol} sector={r.entry.sector} size="xs" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.entry.name}</span>
                      <span className="block truncate t-caption">{r.entry.symbol}</span>
                    </span>
                  </Link>
                </td>
                {showSector && <td className="t-muted">{r.entry.sector}</td>}
                <td><LivePrice symbol={r.entry.symbol} value={r.quote?.lastPrice ?? null} /></td>
                <td><LiveDelta symbol={r.entry.symbol} value={r.quote?.changePct} /></td>
                <td><RangeMark value={r.rangePosition} /></td>
                <td>{pe && Number.isFinite(pe) ? pe.toFixed(1) : "—"}</td>
                <td>{mc && Number.isFinite(mc) ? formatCompactINR(mc) : "—"}</td>
                {showScore && <td><ScorePill score={r.scorecard?.composite} /></td>}
                {showSignal && <td><SignalChip signal={r.signal} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Where today's price sits between the one-year low (left) and high (right). */
function RangeMark({ value }: { value: number | null }) {
  if (value == null) return <span className="t-muted">—</span>;
  const at = Math.max(0, Math.min(100, value));
  return (
    <span role="img" aria-label={`${at.toFixed(0)}% of the way from the one-year low to the high`} className="relative inline-block h-0.5 w-20 bg-border align-middle">
      <span className="absolute -top-1 h-2.5 w-0.5 bg-brand" style={{ left: `${at}%` }} />
    </span>
  );
}
