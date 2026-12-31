import { NextResponse } from "next/server";
import { warmIssues } from "@/lib/ipo-data";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { lists, issues } = await warmIssues();
  return NextResponse.json({ ok: lists > 0, count: issues });
}

export const GET = POST;
