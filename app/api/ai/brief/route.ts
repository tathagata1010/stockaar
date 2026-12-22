import { NextResponse } from "next/server";
import { getAIBrief } from "@/lib/ai-brief";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { createClient } from "@/lib/supabase/server";

// The AI summary for one stock, for signed-in people. The stock page is cached for
// everyone, so it asks for this from the browser instead of working it out per visit.
// One copy per stock is shared by every reader (see lib/ai-brief.ts), so a model runs at
// most once per stock until the copy expires.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Sign in to read the AI summary" }, { status: 401 });
  }
  const url = new URL(request.url);
  const symbol = (url.searchParams.get("symbol") ?? "").toUpperCase();
  const exchange = url.searchParams.get("exchange") === "BSE" ? "BSE" : "NSE";
  if (!NSE_SYMBOLS.some((s) => s.symbol === symbol)) return NextResponse.json({ error: "Unknown stock" }, { status: 404 });
  const brief = await getAIBrief(symbol, exchange).catch(() => null);
  if (!brief) return NextResponse.json({ error: "The AI summary is not available right now" }, { status: 503 });
  return NextResponse.json({ data: brief }, { headers: { "Cache-Control": "private, max-age=300" } });
}
