import { siteUrl } from "@/lib/seo";
import { NextResponse } from "next/server";
import { getAllIndices } from "@/lib/market";
import { getTopMovers } from "@/lib/movers";
import { sendEmail } from "@/lib/email";
import { buildBriefHtml } from "@/lib/newsletter";
import { APP_NAME } from "@/lib/constants";
import { isJob } from "@/lib/auth/job-key";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!isJob(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const to = url.searchParams.get("email");
  if (!to) return NextResponse.json({ error: "missing ?email=" }, { status: 400 });

  const [indices, movers] = await Promise.all([
    getAllIndices().catch(() => []),
    getTopMovers(5).catch(() => ({ gainers: [], losers: [], updatedAt: Date.now() })),
  ]);

  const site = siteUrl();
  const dateStr = new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "short", year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const html = buildBriefHtml({
    dateStr,
    indices: indices.map((idx) => ({ name: idx.name, price: idx.lastPrice, changePct: idx.changePct })),
    gainers: movers.gainers,
    losers: movers.losers,
    siteUrl: site,
    isDemo: true,
  });

  const res = await sendEmail({
    to,
    subject: `Demo · ${APP_NAME} market brief · ${dateStr}`,
    html,
  });
  if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 500 });
  return NextResponse.json({ ok: true, id: res.id, to, indices: indices.length, gainers: movers.gainers.length, losers: movers.losers.length });
}
