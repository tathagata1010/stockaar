import { NextResponse } from "next/server";
import { isMarketOpen } from "@/lib/constants";
import { getPulse } from "@/lib/pulse";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The latest price of everything, for figures that keep up while a page is open (lib/live.ts). */
export async function GET() {
  const data = await getPulse().catch(() => null);
  if (!data) return NextResponse.json({ error: "Prices are not available right now" }, { status: 503, headers: { "Cache-Control": "public, s-maxage=30" } });
  return NextResponse.json({ data }, { headers: { "Cache-Control": isMarketOpen() ? "public, max-age=20, s-maxage=60, stale-while-revalidate=120" : "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } });
}
