import { NextResponse } from "next/server";
import { searchStart } from "@/lib/search-start";

export const dynamic = "force-dynamic";

/** The same for everyone, so the CDN answers almost every request. */
export async function GET() {
  return NextResponse.json({ data: await searchStart() }, { headers: { "Cache-Control": "public, max-age=900, s-maxage=900, stale-while-revalidate=86400" } });
}
