import { NextResponse } from "next/server";
import { warmStatements } from "@/lib/statements";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return (req.headers.get("authorization") || "") === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const t0 = Date.now();
  const count = await warmStatements().catch(() => 0);
  if (!count) return NextResponse.json({ error: "statement feed unavailable", ms: Date.now() - t0 }, { status: 502 });
  return NextResponse.json({ data: { count, ms: Date.now() - t0 } });
}
