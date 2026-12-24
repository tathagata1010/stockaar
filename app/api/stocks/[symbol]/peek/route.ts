import { NextResponse } from "next/server";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";
import { symbolParam } from "@/lib/utils";

export const dynamic = "force-dynamic";

export type Peek = { name: string; sector: string; price: number | null; day: number | null; year: number | null; line: number[]; profit: number | null; roe: number | null; pe: number | null; lists: string[]; warnings: number };

/** One company in a few figures, for the small card that opens over its name. Read from the day's file, so it asks no one else. */
export async function GET(_: Request, { params }: { params: Promise<{ symbol: string }> }) {
  const symbol = symbolParam((await params).symbol), meta = SYMBOL_META_BY_SYMBOL[symbol];
  if (!meta) return NextResponse.json({ error: "Unknown company" }, { status: 404 });
  const data = await getScanData(), r = data?.results.rows[symbol];
  if (!data || !r) return NextResponse.json({ error: "No figures yet" }, { status: 503 });
  const lists = (data.results.bySymbol[symbol] ?? []).flatMap((id) => findScan(id) ?? []);
  const peek: Peek = { name: meta.name, sector: meta.industry ?? meta.sector, price: r.p, day: r.d, year: r.r1y, line: r.sp, profit: r.ey, roe: r.roe, pe: r.pe, lists: lists.filter((l) => l.group !== "Caution").map((l) => l.name), warnings: lists.filter((l) => l.group === "Caution").length };
  return NextResponse.json({ data: peek }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" } });
}
