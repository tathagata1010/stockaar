import { NextResponse, type NextRequest } from "next/server";
import { codeFactor } from "@/lib/auth/who";
import { NEXT_COOKIE, safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * The way back from Google, and from email links that still go through Supabase first. The code in
 * the address only works together with a cookie set when this browser asked for it, so a link made
 * by someone else logs nobody in.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, code = q.get("code");
  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, request.nextUrl.origin));
    res.cookies.delete(NEXT_COOKIE);
    return res;
  };
  if (!code) {
    // Changing an email takes a tap in both inboxes; Supabase says so after the first.
    if (q.get("message")) return go("/auth/login?notice=half");
    return go(q.get("error_code") === "otp_expired" ? "/auth/login?notice=link" : "/auth/login?notice=google");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  // An email link opened in another browser than the one that asked: the address is confirmed all the same.
  if (error) return go("/auth/login?notice=link");
  const reset = (data as { redirectType?: string | null }).redirectType === "recovery";
  const next = reset ? "/auth/reset" : safeNext(request.cookies.get(NEXT_COOKIE)?.value);
  return go(codeFactor(data.user) ? `/auth/two-step?next=${encodeURIComponent(next)}` : next);
}
