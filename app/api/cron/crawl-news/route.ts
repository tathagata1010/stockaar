import { NextResponse } from "next/server";
import { collectAnnouncements } from "@/lib/announcements";
import { crawlOnce } from "@/lib/news/crawler";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const t0 = Date.now();
  const [result, announcements] = await Promise.all([crawlOnce(), collectAnnouncements().catch(() => null)]);
  return NextResponse.json({ ...result, announcements: announcements?.items.length ?? null, ms: Date.now() - t0 });
}
