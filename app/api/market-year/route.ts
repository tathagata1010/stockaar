import { NextResponse } from "next/server";
import { getIndexFile, getStockDays } from "@/lib/market-days";
import { marketYear } from "@/lib/market-year";

export const dynamic = "force-dynamic";

/** Every company week by week over the past year (lib/market-year.ts). It changes once a day, so the CDN answers nearly every request. */
export async function GET() {
  const [days, index] = await Promise.all([getStockDays(), getIndexFile()]), data = marketYear(days, index);
  if (!data) return NextResponse.json({ error: "The year is not ready yet" }, { status: 503, headers: { "Cache-Control": "public, s-maxage=60" } });
  return NextResponse.json({ data }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" } });
}
