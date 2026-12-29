import { NextResponse } from "next/server";
import sitemap from "@/app/sitemap";
import { isJob } from "@/lib/auth/job-key";
import { TELL_KEY, worthTelling } from "@/lib/tell-search";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Tells Bing, and the engines and assistants that read its list, which pages changed today. Google does not take these; it reads the sitemap. */
export async function GET(req: Request) {
  if (!isJob(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const site = siteUrl(), urlList = worthTelling(await sitemap(), new Date());
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({ host: new URL(site).host, key: TELL_KEY, keyLocation: `${site}/${TELL_KEY}.txt`, urlList }),
  }).catch(() => null);
  return NextResponse.json({ ok: !!res?.ok, sent: urlList.length, answer: res?.status ?? null }, { status: res?.ok ? 200 : 502 });
}
