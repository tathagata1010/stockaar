import { NextResponse } from "next/server";
import { getStory } from "@/lib/story-data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** A company in thirty seconds (lib/story.ts). The same for everyone, so the CDN keeps it for an hour. */
export async function GET(_req: Request, props: { params: Promise<{ symbol: string }> }) {
  const symbol = decodeURIComponent((await props.params).symbol).toUpperCase();
  const data = await getStory(symbol).catch(() => null);
  if (!data) return NextResponse.json({ error: "No story for this company yet" }, { status: 404, headers: { "Cache-Control": "public, s-maxage=600" } });
  // One without its six answers had a slow source behind it, so it is asked for again soon.
  const whole = data.scenes.at(-1)?.kind === "verdict";
  return NextResponse.json({ data }, { headers: { "Cache-Control": `public, max-age=300, s-maxage=${whole ? 3600 : 120}, stale-while-revalidate=${whole ? 86_400 : 600}` } });
}
