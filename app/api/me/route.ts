import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/auth/user";
import { endOfSession, isOldSession } from "@/lib/supabase/cookies";

export const dynamic = "force-dynamic";

/** Whose account menu to show. Public pages ask from the browser, so the pages themselves stay the same for everyone. */
export async function GET() {
  const who = await currentUser(), jar = await cookies(), has = jar.getAll();
  if (who.state === "out") {
    // The session has ended somewhere else: clear what is left of it, so pages stop asking.
    for (const c of endOfSession(has)) jar.set(c.name, c.value, c.options);
  } else if (isOldSession(has)) {
    await who.me.supabase.auth.refreshSession();
  }
  return NextResponse.json({ data: { email: who.state === "in" ? who.me.user.email ?? null : null } }, { headers: { "Cache-Control": "private, no-store" } });
}
