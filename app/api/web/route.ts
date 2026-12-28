import { NextResponse } from "next/server";
import { getWeb } from "@/lib/links-data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The whole web of companies in one small file, the same for everyone, so the CDN answers nearly all of them. */
export async function GET() {
  const web = await getWeb().catch(() => null);
  if (!web) return NextResponse.json({ error: "The links are not ready. Try again in a minute." }, { status: 503 });
  return NextResponse.json({ data: web }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" } });
}
