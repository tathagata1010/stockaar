import { cache } from "react";
import { Columns } from "@/components/charts/Columns";
import { WhatIf } from "@/components/stock/WhatIf";
import { Fold, Folds } from "@/components/ui/Fold";
import { Panel } from "@/components/ui/Panel";
import { fetchYahooHistory } from "@/lib/history";
import type { YearFigures } from "@/lib/statements";

const yearName = (y: string) => (y.endsWith("-03") ? `FY${y.slice(2, 4)}` : y.slice(0, 4));
const historyOf = cache((symbol: string, exchange: "NSE" | "BSE") => fetchYahooHistory(symbol, exchange, "5y").catch(() => null));

/** The price at the end of each financial year over that year's profit per share. */
async function pastPe(symbol: string, exchange: "NSE" | "BSE", years: YearFigures[]): Promise<{ label: string; pe: number }[]> {
  const points = (await historyOf(symbol, exchange))?.points ?? [];
  if (points.length < 50) return [];
  return years.flatMap((y) => {
    if (!y.profit || y.profit <= 0 || !y.shares) return [];
    // The last close on or before the year's end. Statements give a month, so the month's end is used.
    const [yr, mo] = y.y.split("-").map(Number);
    const end = Date.UTC(yr, mo, 0, 23, 59);
    const close = [...points].reverse().find((p) => p.t <= end);
    if (!close || end - close.t > 20 * 86_400_000) return [];
    return [{ label: yearName(y.y), pe: close.p / (y.profit / y.shares) }];
  });
}

/** Today's P/E against the company's own past, then a pair of sliders to try other numbers. */
export async function ValuationHistory({ symbol, exchange, years, peNow, price, eps }: { symbol: string; exchange: "NSE" | "BSE"; years: YearFigures[]; peNow: number | null; price: number | null; eps: number | null }) {
  if (!peNow || peNow <= 0) return null;
  const rows = await pastPe(symbol, exchange, years);
  const past = rows.map((r) => r.pe), sorted = [...past].sort((a, b) => a - b), middle = sorted[Math.floor(sorted.length / 2)];
  const words = rows.length < 2 ? "" : peNow > sorted.at(-1)! ? "higher than at any year end shown" : peNow < sorted[0] ? "lower than at any year end shown" : peNow > middle * 1.15 ? "above its usual level" : peNow < middle * 0.85 ? "below its usual level" : "close to its usual level";
  const one = (v: number) => v.toFixed(1);
  return (
    <>
      {rows.length >= 2 && (
        <Panel title="Is it expensive against its own past?" lead={`Today's P/E of ${one(peNow)} is ${words}.`} note="P/E at each year end: the closing price over that year's profit per share. A higher number means more is paid for each rupee of profit.">
          <Columns unit="times" labels={[...rows.map((r) => r.label), "Now"]} series={[{ name: "P/E", tone: "d1", values: [...past, peNow] }]} />
        </Panel>
      )}
      {price !== null && eps !== null && eps > 0 && (
        <Folds className="lg:col-span-2">
          <Fold title="Try your own numbers" says="A price is profit per share times P/E. Move either one and see what the price would be.">
            <WhatIf price={price} eps={eps} pe={price / eps} past={past} />
            <p className="max-w-3xl t-caption">This multiplies the two numbers you set and nothing more. It is not a forecast or a target.</p>
          </Fold>
        </Folds>
      )}
    </>
  );
}
