import { NextResponse } from "next/server";
import { getFundBook } from "@/lib/funds/data";
import { slimOf } from "@/lib/funds/slim";
import { oncePer } from "@/lib/market-days";

export const dynamic = "force-dynamic";
const slim = oncePer(slimOf);

/** Every fund in a few figures (lib/funds/slim.ts). The same for everyone, and new once a day. */
export async function GET() {
  return NextResponse.json({ data: slim(await getFundBook()) }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" } });
}
