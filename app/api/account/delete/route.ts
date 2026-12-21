import { NextResponse } from "next/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ confirm: z.literal("DELETE") });

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("unauthorized", 401);

  if (!bodySchema.safeParse(await request.json().catch(() => null)).success) {
    return fail("Type DELETE to confirm.", 400);
  }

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
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return NextResponse.json({ data: { deleted: true } });
}
