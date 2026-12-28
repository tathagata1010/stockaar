import { NextResponse } from "next/server";
import { warmUniverse } from "@/lib/universe";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const t0 = Date.now();
  try {
    const count = await warmUniverse();
    return NextResponse.json({ count, ms: Date.now() - t0 });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error)?.message ?? "warm-universe failed", ms: Date.now() - t0 },
      { status: 500 },
    );
  }
}
