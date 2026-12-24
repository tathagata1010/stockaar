import { NextResponse } from "next/server";
import { MARKET } from "@/lib/index-days";
import { getIndexFile, getStockDays, oncePer } from "@/lib/market-days";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { packCloses, type ShapePack, type ShapeStock } from "@/lib/shapes";
import { seriesOf, type StockDays } from "@/lib/stock-days";

export const dynamic = "force-dynamic";

const known = new Map(NSE_SYMBOLS.map((s) => [s.symbol, s]));
const stocksOf = oncePer((file: StockDays): ShapeStock[] => {
  const all = Object.keys(file.rows).flatMap((s) => {
    const series = seriesOf(file, s), packed = packCloses(series.map((d) => d.close));
    const traded = series.slice(-20).reduce((sum, d) => sum + (d.traded ?? 0), 0);
    // Not traded on the latest day: its chart does not end today.
    return packed && series.at(-1)!.close !== null && known.has(s) ? [{ traded, row: { s, n: known.get(s)!.name, g: known.get(s)!.sector as string, big: false, lo: Number(packed.lo.toPrecision(5)), hi: Number(packed.hi.toPrecision(5)), c: packed.c } }] : [];
  }).sort((a, b) => b.traded - a.traded);
  return all.map(({ row }, i) => ({ ...row, big: i < 200 }));
});

/** A year of closes for every stock in one small file. The same for everyone, so the CDN keeps it. */
export async function GET() {
  const [stocks, index] = await Promise.all([getStockDays(), getIndexFile()]);
  const at = new Map(index.days.map((d, i) => [d, i]));
  const market = packCloses(stocks.days.map((d) => index.rows[MARKET]?.d[at.get(d) ?? -1] ?? null));
  if (!market) return NextResponse.json({ error: "Prices are not ready yet" }, { status: 503 });
  const pack: ShapePack = { days: stocks.days, market, stocks: stocksOf(stocks) };
  return NextResponse.json({ data: pack }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" } });
}
