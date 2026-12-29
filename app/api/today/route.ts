import { NextResponse } from "next/server";
import { getPool } from "@/lib/deck-data";

export const dynamic = "force-dynamic";

/** Today's cards, the same for everyone. Which ones to show, and in what order, is worked out in the browser. */
export async function GET() {
  return NextResponse.json({ data: await getPool() }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800, stale-while-revalidate=21600" } });
}
