import { NextResponse } from "next/server";
import { isJob } from "@/lib/auth/job-key";
import { warmIssues } from "@/lib/ipo-data";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

/** Reads NSE's list of issues, how often the current ones have been asked for, and any new session's prices. Safe to call any number of times. */
export async function GET(req: Request) {
  if (!isJob(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const started = Date.now();
  return NextResponse.json({ data: { ...(await warmIssues()), ms: Date.now() - started } });
}
