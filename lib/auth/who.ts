import type { SupabaseClient, User } from "@supabase/supabase-js";

// Who is asking. The proxy, every personal page and every personal API use this one answer:
// Supabase confirms the session on each request (the cookie alone is never believed), the email
// is confirmed, and two-step login is finished when it is on.

/** How and when this session logged in, newest first. */
type Claims = { aal?: string; amr?: { method: string; timestamp: number }[] };
export type Me = { supabase: SupabaseClient; user: User; claims: Claims };
export type Who = { state: "out" } | { state: "code"; me: Me } | { state: "in"; me: Me };

export async function whoIs(supabase: SupabaseClient): Promise<Who> {
  const { data: { user } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user || user.is_anonymous || !user.email_confirmed_at) return { state: "out" };
  // Supabase has just confirmed this very token, so what is written in it can be read here.
  const { data: { session } } = await supabase.auth.getSession();
  const me: Me = { supabase, user, claims: claimsOf(session?.access_token) };
  return codeFactor(user) && me.claims.aal !== "aal2" ? { state: "code", me } : { state: "in", me };
}

function claimsOf(token: string | undefined): Claims {
  try { return JSON.parse(Buffer.from(token!.split(".")[1], "base64url").toString("utf8")) as Claims; } catch { return {}; }
}

/** The authenticator app this account uses, when two-step login is on. */
export const codeFactor = (user: User) => user.factors?.find((f) => f.status === "verified" && f.factor_type === "totp") ?? null;

/** False for someone who has only ever used Google. */
export const hasPassword = (user: User) => !!user.identities?.some((i) => i.provider === "email");

const within = (at: number | undefined, minutes: number) => !!at && Date.now() / 1000 - at < minutes * 60;

/** Logged in, rather than carried over from an earlier visit, in the past ten minutes. */
export const signedInRecently = (claims: Claims) => !!claims.amr?.some((a) => a.method !== "totp" && a.method !== "token_refresh" && within(a.timestamp, 10));

/** Arrived through a link we emailed in the past 15 minutes: proof enough to choose a new password without the old one. */
export const cameByEmailLink = (claims: Claims) => !!claims.amr?.some((a) => (a.method === "recovery" || a.method === "otp") && within(a.timestamp, 15));
