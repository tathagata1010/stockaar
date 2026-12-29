import { NextResponse } from "next/server";
import { allowed, TOO_MANY } from "@/lib/auth/limits";
import { clientIp } from "@/lib/doctor/rate-limit";
import { isIdea } from "@/lib/ideas";
import { vote } from "@/lib/ideas-store";

export const dynamic = "force-dynamic";
const DEVICE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A vote for an idea, or taking it back. No account needed. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { idea?: unknown; device?: unknown; on?: unknown } | null;
  if (!b || !isIdea(b.idea) || typeof b.device !== "string" || !DEVICE.test(b.device) || typeof b.on !== "boolean") return NextResponse.json({ error: "That is not something to vote on." }, { status: 400 });
  if (!(await allowed("vote", { ip: clientIp(req) }))) return NextResponse.json({ error: TOO_MANY }, { status: 429 });
  const votes = await vote(b.idea, b.device, b.on);
  if (votes === null) return NextResponse.json({ error: "Your vote could not be saved. Try again in a minute." }, { status: 503 });
  return NextResponse.json({ data: { votes } });
}
