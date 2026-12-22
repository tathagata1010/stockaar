import { NextResponse } from "next/server";
import { CARD_FORMATS, cardResponse, type CardFormat } from "@/lib/marketing/card";
import { displayLink } from "@/lib/marketing/links";
import { loadBundle } from "@/lib/marketing/store";
import { siteUrl } from "@/lib/seo";

// The share picture for one post of a saved bundle, for example
// /api/marketing/card?task=daily&date=2026-12-21&post=wrap&format=square
// It only draws posts the engine already wrote, never text from the address.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TASKS = new Set(["daily", "weekly", "whats-new", "monthly"]);

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const task = q.get("task") ?? "daily";
  const date = q.get("date") ?? "";
  const id = q.get("post") ?? "";
  const format = (q.get("format") ?? "landscape") as CardFormat;
  if (!TASKS.has(task) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[a-z-]{2,20}$/.test(id) || !(format in CARD_FORMATS)) {
    return NextResponse.json({ error: "task, date (YYYY-MM-DD), post and format (landscape or square) are needed" }, { status: 400 });
  }
  const bundle = await loadBundle(task, date).catch(() => null);
  const post = bundle?.posts.find((p) => p.id === id);
  if (!post) return NextResponse.json({ error: "no such post saved" }, { status: 404 });
  // A saved post never changes, so the picture can be cached for a day.
  return cardResponse(post.card, format, displayLink(siteUrl()), { "Cache-Control": "public, max-age=86400, s-maxage=86400" });
}
