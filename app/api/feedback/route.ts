import { NextResponse } from "next/server";
import { allowed, TOO_MANY } from "@/lib/auth/limits";
import { CONTACT_EMAIL } from "@/lib/constants";
import { clientIp } from "@/lib/doctor/rate-limit";
import { readTold } from "@/lib/ideas";
import { tell } from "@/lib/ideas-store";

export const dynamic = "force-dynamic";

/** Somebody tells us something. No account needed. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { site?: unknown } | null;
  // A box people cannot see: only programs that fill in every box write in it.
  if (body?.site) return NextResponse.json({ data: { sent: true } });
  const told = readTold(body);
  if ("error" in told) return NextResponse.json({ error: told.error }, { status: 400 });
  if (!(await allowed("feedback", { ip: clientIp(req) }))) return NextResponse.json({ error: TOO_MANY }, { status: 429 });
  if (!(await tell(told))) return NextResponse.json({ error: `That did not go through. Please write to ${CONTACT_EMAIL}.` }, { status: 503 });
  return NextResponse.json({ data: { sent: true } });
}
