import { NextResponse } from "next/server";
import { getBook } from "@/lib/book";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** What the portfolio page matches holdings against (lib/book.ts). It is the same for everyone. */
export async function GET() {
  const data = await getBook().catch(() => null);
  if (!data) return NextResponse.json({ error: "Prices are not ready yet. Try again in a minute." }, { status: 503 });
  return NextResponse.json({ data }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=1800, stale-while-revalidate=86400" } });
}
