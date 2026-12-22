import { NextResponse } from "next/server";
import { getAIBrief } from "@/lib/ai-brief";
import { getFundamentals } from "@/lib/fundamentals";
import { getStockStory } from "@/lib/stock-story";
import { getUniverse } from "@/lib/universe";
import { getQuote } from "@/lib/upstox";

// Writes the AI summary and the "today" story for the largest companies before anyone
// asks, so visitors read a stored copy instead of waiting for a model. Every visitor of a
// stock shares one copy, so the cost grows with the number of stocks, not of visitors.
// Groq's free tier allows each model about 8,000 tokens a minute and a daily total, so a
// run writes at most `limit` new ones (default 12) and stops after four minutes.
// Run hourly with `Authorization: Bearer <CRON_SECRET>`; `?limit=` changes the batch.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return (req.headers.get("authorization") || "") === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const t0 = Date.now();
  const deadline = t0 + 240_000;
  const limit = Math.min(50, Math.max(1, Number(new URL(req.url).searchParams.get("limit")) || 12));
  const universe = await getUniverse();
  const largest = universe
    .filter((r) => r.fundamentals?.marketCap)
    .sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0))
    .slice(0, 150);

  let written = 0;
  let stored = 0;
  let failed = 0;
  for (const row of largest) {
    if (written >= limit || Date.now() > deadline) break;
    const { symbol, exchange } = row.entry;
    const brief = await getAIBrief(symbol, exchange).catch(() => null);
    if (!brief) { failed++; continue; }
    if (brief.cached) stored++;
    else written++;
    // The story is short and runs on a different model, so it rides along.
    const [quote, f] = await Promise.all([getQuote(symbol, exchange), getFundamentals(symbol, exchange).catch(() => null)]);
    await getStockStory(symbol, exchange, quote, f, true).catch(() => null);
  }
  return NextResponse.json({ data: { written, alreadyStored: stored, failed, ms: Date.now() - t0 } });
}
