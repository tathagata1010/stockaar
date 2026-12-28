import { NextResponse } from "next/server";
import { getIpos } from "@/lib/ipo-calendar";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { ipos, source } = await getIpos({ force: true });
  return NextResponse.json({ ok: true, source, count: ipos.length });
}

export const GET = POST;
