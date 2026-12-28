import { NextResponse } from "next/server";
import { getFacts } from "@/lib/you-facts";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Every company in a few figures (lib/you-facts.ts), for what each browser works out by itself. It is the same for everyone. */
export async function GET() {
  const data = await getFacts().catch(() => null);
  if (!data) return NextResponse.json({ error: "Figures are not ready yet. Try again in a minute." }, { status: 503 });
  return NextResponse.json({ data }, { headers: { "Cache-Control": "public, max-age=900, s-maxage=1800, stale-while-revalidate=86400" } });
}
