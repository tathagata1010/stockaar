import { NextResponse } from "next/server";
import { refreshInstFlows } from "@/lib/inst-flows";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const t0 = Date.now();
  const payload = await refreshInstFlows();
  return NextResponse.json({
    daysCovered: payload.daysCovered,
    totalDeals: payload.totalDeals,
    symbols: Object.keys(payload.bySymbol).length,
    ms: Date.now() - t0,
  });
}
