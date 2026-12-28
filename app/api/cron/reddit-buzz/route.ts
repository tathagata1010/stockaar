import { NextResponse } from "next/server";
import { refreshBuzz } from "@/lib/reddit-buzz";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const t0 = Date.now();
  const built = await refreshBuzz();
  return NextResponse.json({
    items: built.items.length,
    posts: built.sampleSize,
    news: built.newsSample,
    ms: Date.now() - t0,
  });
}
