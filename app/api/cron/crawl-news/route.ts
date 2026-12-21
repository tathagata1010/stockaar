import { NextResponse } from "next/server";
import { collectAnnouncements } from "@/lib/announcements";
import { crawlOnce } from "@/lib/news/crawler";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  const hdr = req.headers.get("authorization") || "";
  return hdr === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const t0 = Date.now();
  const [result, announcements] = await Promise.all([crawlOnce(), collectAnnouncements().catch(() => null)]);
  return NextResponse.json({ ...result, announcements: announcements?.items.length ?? null, ms: Date.now() - t0 });
}
