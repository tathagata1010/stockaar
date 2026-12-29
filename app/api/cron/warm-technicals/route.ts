import { NextResponse } from "next/server";
import { warmTechnicals } from "@/lib/technical-universe";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isJob(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const t0 = Date.now();
  const snap = await warmTechnicals().catch(() => null);
  if (!snap) return NextResponse.json({ error: "price feed unavailable", ms: Date.now() - t0 }, { status: 502 });
  return NextResponse.json({ data: { count: Object.keys(snap.rows).length, ms: Date.now() - t0 } });
}
