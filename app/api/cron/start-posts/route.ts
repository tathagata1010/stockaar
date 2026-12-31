import { NextResponse } from "next/server";
import { isJob } from "@/lib/auth/job-key";
import { bellAt, ring } from "@/lib/marketing/bell";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Starts the day's social media posts on GitHub at their times (docs/MARKETING.md). Called every quarter of an hour; most calls do nothing. */
export async function GET(req: Request) {
  if (!isJob(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const bell = bellAt(Date.now());
  if (!bell) return NextResponse.json({ ok: true, started: false });
  const { VERCEL_GIT_REPO_OWNER: owner, VERCEL_GIT_REPO_SLUG: repo, MARKETING_START_KEY: key } = process.env;
  if (!owner || !repo || !key) {
    console.error("[start-posts] MARKETING_START_KEY is not set, so no post was started");
    return NextResponse.json({ error: "MARKETING_START_KEY is not set" }, { status: 503 });
  }
  const rung = await ring(`${owner}/${repo}`, key);
  if (!rung.ok) {
    console.error(`[start-posts] ${bell}: ${rung.why}`);
    return NextResponse.json({ error: rung.why }, { status: 502 });
  }
  return NextResponse.json({ ok: true, started: true, bell });
}
