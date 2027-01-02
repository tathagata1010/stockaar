"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { allowed, forgetTries, TOO_MANY } from "@/lib/auth/limits";
import { newPasswordProblem } from "@/lib/auth/password";
import { currentUser } from "@/lib/auth/user";
import { cameByEmailLink, codeFactor } from "@/lib/auth/who";
import { clientIp } from "@/lib/doctor/rate-limit";
import { forgetDevices } from "@/lib/push/devices";
import { NEXT_COOKIE, PENDING_COOKIE, safeNext } from "@/lib/safe-next";
import { siteUrl } from "@/lib/seo";
import { endOfSession } from "@/lib/supabase/cookies";
import { createClient } from "@/lib/supabase/server";

/** `email` goes back into the form, which React empties after each try. */
export type AuthState = { error?: string; email?: string; unconfirmed?: boolean } | null;

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const LIVE = process.env.NODE_ENV === "production";
const shortLived = { httpOnly: true, sameSite: "lax", secure: LIVE, path: "/", maxAge: 900 } as const;

const field = (form: FormData, name: string) => { const v = form.get(name); return typeof v === "string" ? v : ""; };
const emailOf = (form: FormData) => emailSchema.safeParse(field(form, "email")).data ?? null;
const ip = async () => clientIp({ headers: await headers() });

/** Where links in our emails and Google lead back to. Never taken from the request in production, or a forged one could send them elsewhere. */
async function callback() {
  const site = LIVE || process.env.NEXT_PUBLIC_SITE_URL ? siteUrl() : `http://${(await headers()).get("host")}`;
  return `${site}/auth/callback`;
}

/**
 * Asks Supabase for something whose answer would show whether an email has an account. The reader
 * waits the same time and reads the same words either way; the work finishes behind them.
 */
async function quietly<T>(work: Promise<T>): Promise<T | null> {
  const settled = work.catch((e) => { console.error("[auth]", (e as Error).message); return null; });
  after(() => settled);
  let answer: T | null = null;
  void settled.then((v) => { answer = v; });
  await new Promise((r) => setTimeout(r, 1500));
  return answer;
}

export async function signUp(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = emailOf(form), password = field(form, "password");
  if (!email) return { error: "Enter a valid email address." };
  if (form.get("consent") !== "on") return { email, error: "Please confirm you are 18 or older and accept the Terms and Privacy Policy." };
  if (!(await allowed("signup", { ip: await ip(), account: email }))) return { email, error: TOO_MANY };
  const problem = await newPasswordProblem(password, email);
  if (problem) return { email, error: problem };

  const supabase = await createClient();
  const done = await quietly(supabase.auth.signUp({ email, password, options: { emailRedirectTo: await callback() } }));
  if (done?.error?.code === "weak_password") return { email, error: "That password is too weak. Make it longer." };
  if (done?.error) console.error("[auth:signup]", done.error.code, done.error.status);
  // Only when confirming emails is switched off in Supabase.
  if (done?.data.session) {
    revalidatePath("/", "layout");
    redirect("/watchlist");
  }
  // The same page for a new email, one that already has an account, and one Supabase would not write to.
  (await cookies()).set(PENDING_COOKIE, email, shortLived);
  redirect("/auth/check-email");
}

export async function resendConfirmation(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = emailOf(form);
  if (!email) return { error: "Enter a valid email address." };
  if (!(await allowed("email", { ip: await ip(), account: email }))) return { error: TOO_MANY };
  const supabase = await createClient();
  const done = await quietly(supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: await callback() } }));
  if (done?.error) console.error("[auth:resend]", done.error.code, done.error.status);
  (await cookies()).set(PENDING_COOKIE, email, shortLived);
  redirect("/auth/check-email?sent=1");
}

export async function signIn(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = emailOf(form), password = field(form, "password"), next = safeNext(form.get("next"));
  if (!email || !password) return { email: email ?? undefined, error: "Enter your email and password." };
  if (!(await allowed("login", { ip: await ip(), account: email }))) return { email, error: `${TOO_MANY} You can also reset your password or use Google.` };

  const supabase = await createClient(), started = Date.now();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // A wrong email is quicker to turn down than a wrong password, so every refusal takes a full second.
    await new Promise((r) => setTimeout(r, Math.max(0, started + 1000 - Date.now())));
    // Supabase says this only after the password was right, so it tells a stranger nothing.
    if (error.code === "email_not_confirmed") return { email, error: "Confirm your email first. The link is in your inbox.", unconfirmed: true };
    if (error.status === 429) return { email, error: TOO_MANY };
    if (error.code !== "invalid_credentials") console.error("[auth:login]", error.code, error.status);
    return { email, error: error.status && error.status < 500 ? "Email or password is incorrect." : "We could not log you in just now. Try again in a minute." };
  }
  if (codeFactor(data.user)) redirect(`/auth/two-step?next=${encodeURIComponent(next)}`);
  revalidatePath("/", "layout");
  redirect(next);
}

/** The second step: six digits from the reader's own app. */
export async function enterCode(_prev: AuthState, form: FormData): Promise<AuthState> {
  const who = await currentUser(), next = safeNext(form.get("next"));
  if (who.state === "out") redirect("/auth/login");
  if (who.state === "in") redirect(next);
  if (!(await allowed("code", { ip: await ip(), account: who.me.user.id }))) return { error: TOO_MANY };
  const { error } = await who.me.supabase.auth.mfa.challengeAndVerify({ factorId: codeFactor(who.me.user)!.id, code: field(form, "code").replace(/\s/g, "") });
  if (error) return { error: error.status === 429 ? TOO_MANY : "That code did not work. Use the newest one from your app." };
  revalidatePath("/", "layout");
  redirect(next);
}

export async function signInWithGoogle(form: FormData) {
  // Carried in a cookie, not the redirect URL, so Supabase's allow-list still matches.
  (await cookies()).set(NEXT_COOKIE, safeNext(form.get("next")), { ...shortLived, maxAge: 600 });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callback(), queryParams: form.get("again") ? { prompt: "select_account" } : undefined },
  });
  if (error || !data.url) redirect("/auth/login?notice=google");
  redirect(data.url);
}

export async function forgotPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = emailOf(form);
  if (!email) return { error: "Enter a valid email address." };
  if (!(await allowed("email", { ip: await ip(), account: email }))) return { error: TOO_MANY };
  const supabase = await createClient();
  const done = await quietly(supabase.auth.resetPasswordForEmail(email, { redirectTo: await callback() }));
  if (done?.error) console.error("[auth:forgot]", done.error.code, done.error.status);
  redirect("/auth/forgot?sent=1");
}

/** Sets a new password for someone who came through a link we emailed. Then every device has to log in again. */
export async function resetPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const who = await currentUser();
  if (who.state === "code") redirect("/auth/two-step?next=/auth/reset");
  if (who.state === "out" || !cameByEmailLink(who.me.claims)) redirect("/auth/forgot?old=1");
  const { supabase, user } = who.me, password = field(form, "password");
  if (!(await allowed("prove", { ip: await ip(), account: user.id }))) return { error: TOO_MANY };
  const problem = await newPasswordProblem(password, user.email);
  if (problem) return { error: problem };
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: "That is your old password. Choose a different one." };
  if (error) {
    console.error("[auth:reset]", error.code, error.status);
    return { error: error.code === "weak_password" ? "That password is too weak. Make it longer." : "We could not change it just now. Try again in a minute." };
  }
  await endHere("global");
  // Someone guessing the old password may have used up the owner's own tries.
  await forgetTries("login", { ip: await ip(), account: user.email });
  redirect("/auth/login?notice=changed");
}

/** Uses the one-time code in a link we emailed. It takes a tap, so a mail scanner that opens links does not use it up. */
export async function openEmailLink(_prev: AuthState, form: FormData): Promise<AuthState> {
  const link = z.object({ token_hash: z.string().min(10).max(200), type: z.enum(["email", "signup", "recovery", "email_change"]) })
    .safeParse({ token_hash: field(form, "token_hash"), type: field(form, "type") });
  if (!link.success) redirect("/auth/login?notice=link");
  if (!(await allowed("link", { ip: await ip() }))) return { error: TOO_MANY };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp(link.data);
  if (error) redirect(link.data.type === "recovery" ? "/auth/forgot?old=1" : "/auth/login?notice=link");
  revalidatePath("/", "layout");
  const next = link.data.type === "recovery" ? "/auth/reset" : link.data.type === "email_change" ? "/account" : "/watchlist";
  // Changing an email takes a tap in both inboxes; the first one logs nobody in.
  if (!data.session) redirect("/auth/login?notice=half");
  redirect(data.user && codeFactor(data.user) ? `/auth/two-step?next=${encodeURIComponent(next)}` : next);
}

/** Ends the session at Supabase, then clears this browser whether or not Supabase answered. */
async function endHere(scope: "local" | "global") {
  const supabase = await createClient();
  // A device that is logged out gets no more notifications. One browser on its own sees to that itself (components/auth/LogOutForm.tsx).
  if (scope === "global") {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await forgetDevices(supabase, user.id);
  }
  const { error } = await supabase.auth.signOut({ scope }).catch((e) => ({ error: e as Error }));
  if (error) console.error("[auth:logout]", error.message);
  const jar = await cookies();
  for (const c of endOfSession(jar.getAll())) jar.set(c.name, c.value, c.options);
  revalidatePath("/", "layout");
}

/** This browser only. The page then reloads itself (components/auth/LogOutForm.tsx). */
export async function signOut(): Promise<void> {
  await endHere("local");
}

/** Every phone and computer. */
export async function signOutEverywhere(): Promise<void> {
  await endHere("global");
}
