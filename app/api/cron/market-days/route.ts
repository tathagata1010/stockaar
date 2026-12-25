import { NextResponse } from "next/server";
import { daysAfter, warmMarketDays } from "@/lib/market-days";
import { warmFutures } from "@/lib/futures-days";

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
  const days = await warmMarketDays();
  // Futures and the exchange's watch list never hold up the prices.
  const futures = await warmFutures(daysAfter(new Date(Date.now() - 12 * 86_400_000).toISOString().slice(0, 10))).catch((e: Error) => ({ error: e.message }));
  return NextResponse.json({ data: { ...days, futures, ms: Date.now() - started } });
}
