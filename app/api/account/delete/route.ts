import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { z } from "zod";
import { proveOwner } from "@/lib/auth/prove";
import { requireUser } from "@/lib/auth/user";
import { clientIp } from "@/lib/doctor/rate-limit";
import { endOfSession } from "@/lib/supabase/cookies";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ confirm: z.literal("DELETE"), password: z.string().max(200).optional(), code: z.string().max(10).optional() });

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Type DELETE to confirm.", 400);
  const proved = await proveOwner(me, body.data, clientIp(request));
  if (!proved.ok) return fail(proved.error, 403);
  // Only the check was wanted, not a second login.
  await proved.fresh?.auth.signOut({ scope: "local" });

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("plan, subscription_status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (profileError) return fail("Could not check your account. Try again.", 503);
  if (profile && profile.plan !== "free" && profile.subscription_status !== "cancelled") {
    return fail("Cancel your subscription first so you are not charged again.", 409);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return fail("Server not configured.", 500);

  // Removing an auth user needs the service role. It only acts on the verified caller's own id and email.
  const admin = createServiceClient(url, serviceKey, { auth: { persistSession: false } });
  if (user.email) {
    const { error } = await admin.from("newsletter_subscribers").delete().eq("email", user.email.toLowerCase());
    if (error) return fail("Could not delete your data. Try again.", 500);
  }
  // Every user-owned table references auth.users with on delete cascade.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account:delete]", error.message);
    return fail("Could not delete your account. Try again.", 500);
  }
  const jar = await cookies();
  for (const c of endOfSession(jar.getAll())) jar.set(c.name, c.value, c.options);
  return NextResponse.json({ data: { deleted: true } });
}
