import { NextResponse } from "next/server";
import { getDesk } from "@/lib/desk";

export const dynamic = "force-dynamic";

/** The same for everyone. Which tools to show is worked out in the browser. */
export async function GET() {
  return NextResponse.json({ data: await getDesk() }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" } });
}
