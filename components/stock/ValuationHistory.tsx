import { fetchYahooHistory } from "@/lib/history";
import type { YearFigures } from "@/lib/statements";

const yearName = (y: string) => (y.endsWith("-03") ? `FY${y.slice(2, 4)}` : y.slice(0, 4));

/** The price at the end of each financial year against that year's profit, beside today's. */
export async function ValuationHistory({ symbol, exchange, years, peNow }: { symbol: string; exchange: "NSE" | "BSE"; years: YearFigures[]; peNow: number | null }) {
  if (!peNow || peNow <= 0 || years.length < 2) return null;
  const history = await fetchYahooHistory(symbol, exchange, "5y").catch(() => null);
  const points = history?.points ?? [];
  if (points.length < 50) return null;
  const rows = years.flatMap((y) => {
    if (!y.profit || y.profit <= 0 || !y.shares) return [];
    // The last close on or before the year's end. Statements give a month, so the month's end is used.
    const [yr, mo] = y.y.split("-").map(Number);
    const end = Date.UTC(yr, mo, 0, 23, 59);
    const close = [...points].reverse().find((p) => p.t <= end);
    if (!close || end - close.t > 20 * 86_400_000) return [];
    return [{ label: yearName(y.y), pe: close.p / (y.profit / y.shares) }];
  });
  if (rows.length < 2) return null;
  const all = [...rows, { label: "Now", pe: peNow }];
  const top = Math.max(...all.map((r) => r.pe));
  const past = rows.map((r) => r.pe);
  const middle = [...past].sort((a, b) => a - b)[Math.floor(past.length / 2)];
  const words = peNow > Math.max(...past) ? "higher than at any year end shown" : peNow < Math.min(...past) ? "lower than at any year end shown" : peNow > middle * 1.15 ? "above its usual level" : peNow < middle * 0.85 ? "below its usual level" : "close to its usual level";
  return (
    <div className="mt-10 max-w-2xl">
      <h3 className="t-h3">Is it expensive against its own past?</h3>
      <p className="mt-0.5 text-sm t-mid">Today&apos;s P/E of {peNow.toFixed(1)} is {words}.</p>
      <ul className="mt-3 space-y-1.5">
        {all.map((r) => (
          <li key={r.label} className="grid grid-cols-[52px_minmax(0,1fr)_52px] items-center gap-3 text-sm">
            <span className={r.label === "Now" ? "font-medium" : "t-muted"}>{r.label}</span>
            <span aria-hidden className="h-4 rounded-sm bg-bg-2"><span className={`block h-full rounded-sm ${r.label === "Now" ? "bg-mark" : "bg-border-strong"}`} style={{ width: `${Math.max(2, (r.pe / top) * 100)}%` }} /></span>
            <span className="text-right tabular-nums">{r.pe.toFixed(1)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 t-caption">P/E at each year end: the closing price divided by that year&apos;s profit per share. A higher number means more is paid for each rupee of profit.</p>
    </div>
  );
}
