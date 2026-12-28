import { NextResponse } from "next/server";
import { ingestRecentFilings } from "@/lib/guidance";
import { refreshStakes } from "@/lib/stake-changes";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const days = Number(url.searchParams.get("days") ?? "2");
  const limit = Number(url.searchParams.get("limit") ?? "50");
  const concurrency = Number(url.searchParams.get("concurrency") ?? "6");
  // Large holders' notices are one more small request, and must not stop the filings.
  const [stats, stakes] = await Promise.all([ingestRecentFilings({ days, limit, concurrency }), refreshStakes().catch(() => null)]);
  return NextResponse.json({ ...stats, stakes });
}
