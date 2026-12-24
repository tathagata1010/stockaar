import { NextResponse } from "next/server";
import { warmMarketDays } from "@/lib/market-days";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== "production";
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

/** Adds the sessions NSE has published since the last run. Safe to call any number of times. */
export async function GET(req: Request) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const started = Date.now();
  return NextResponse.json({ data: { ...(await warmMarketDays()), ms: Date.now() - started } });
}
