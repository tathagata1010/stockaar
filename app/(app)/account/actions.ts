"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { allowed, TOO_MANY } from "@/lib/auth/limits";
import { newPasswordProblem } from "@/lib/auth/password";
import { proveOwner } from "@/lib/auth/prove";
import { currentUser } from "@/lib/auth/user";
import { codeFactor, type Me } from "@/lib/auth/who";
import { APP_NAME } from "@/lib/constants";
import { clientIp } from "@/lib/doctor/rate-limit";
import { forgetDevices } from "@/lib/push/devices";
import { siteUrl } from "@/lib/seo";

export type SecurityState = { error?: string; done?: string; setup?: { id: string; picture: string; key: string } } | null;

const LATER = "We could not do that just now. Try again in a minute.";
const field = (form: FormData, name: string) => { const v = form.get(name); return typeof v === "string" ? v : ""; };

async function me(): Promise<Me> {
  const who = await currentUser();
  if (who.state !== "in") redirect("/auth/login?next=/account");
  return who.me;
}

/** Checks it is the owner, then carries on as the login that check just made, so this browser gets a new session too. */
async function owner(form: FormData): Promise<{ user: Me; error?: undefined } | { error: string }> {
  const user = await me(), proof = { password: field(form, "current"), code: field(form, "code") };
  const proved = await proveOwner(user, proof, clientIp({ headers: await headers() }));
  if (!proved.ok) return { error: proved.error };
  return proved.fresh && !(await adopt(user, proved.fresh)) ? { error: LATER } : { user };
}

async function adopt(user: Me, fresh: SupabaseClient): Promise<boolean> {
  const { data: { session } } = await fresh.auth.getSession();
  if (!session) return false;
  await user.supabase.auth.signOut({ scope: "local" });
  const { error } = await user.supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
  return !error;
}

/** Whoever had to log out should not go on getting the alerts either. We cannot tell which device is this one, so all of them stop. */
const quieted = async ({ supabase, user }: Me) => ((await forgetDevices(supabase, user.id)) ? " Notifications are off everywhere: turn them on again under Alerts." : "");

export async function changePassword(_prev: SecurityState, form: FormData): Promise<SecurityState> {
  const who = await me(), password = field(form, "password");
  // Before asking for the old one again, so a weak choice does not use up a try.
  const problem = await newPasswordProblem(password, who.user.email);
  if (problem) return { error: problem };
  const checked = await owner(form);
  if (checked.error !== undefined) return { error: checked.error };
  const { error } = await checked.user.supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: "That is your current password. Choose a different one." };
  if (error) { console.error("[account:password]", error.code, error.status); return { error: error.code === "weak_password" ? "That password is too weak. Make it longer." : LATER }; }
  revalidatePath("/account");
  return { done: `Your password is changed. Other devices are logged out.${await quieted(checked.user)}` };
}

export async function changeEmail(_prev: SecurityState, form: FormData): Promise<SecurityState> {
  const who = await me(), email = z.string().trim().toLowerCase().max(254).email().safeParse(field(form, "email")).data;
  if (!email) return { error: "Enter a valid email address." };
  if (email === who.user.email) return { error: "That is already your email." };
  if (!(await allowed("email", { ip: clientIp({ headers: await headers() }), account: who.user.id }))) return { error: TOO_MANY };
  const checked = await owner(form);
  if (checked.error !== undefined) return { error: checked.error };
  const { error } = await checked.user.supabase.auth.updateUser({ email }, { emailRedirectTo: `${siteUrl()}/auth/callback` });
  if (error?.status === 429) return { error: TOO_MANY };
  // Not said out loud, or this box would tell anyone which emails have an account.
  if (error && error.code !== "email_exists") { console.error("[account:email]", error.code, error.status); return { error: LATER }; }
  return { done: `If ${email} can be used, we sent a link to it and one to ${who.user.email}. Open both to finish. Until then nothing changes.` };
}

/** Step one of turning two-step login on: a picture for the reader's authenticator app to scan. */
export async function startTwoStep(_prev: SecurityState, form: FormData): Promise<SecurityState> {
  const checked = await owner(form);
  if (checked.error !== undefined) return { error: checked.error };
  const { supabase, user } = checked.user;
  if (codeFactor(user)) return { error: "Two-step login is already on." };
  // Left over from a try that was not finished.
  for (const f of user.factors ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app", issuer: APP_NAME });
  if (error) { console.error("[account:two-step]", error.code, error.status); return { error: LATER }; }
  return { setup: { id: data.id, picture: data.totp.qr_code, key: data.totp.secret } };
}

/** Step two: a first code shows that the app is set up, and only then is it asked for at login. */
export async function finishTwoStep(prev: SecurityState, form: FormData): Promise<SecurityState> {
  const who = await me(), { supabase, user } = who, id = field(form, "factor");
  if (!z.string().uuid().safeParse(id).success) return { error: LATER };
  if (!(await allowed("code", { ip: clientIp({ headers: await headers() }), account: user.id }))) return { ...prev, error: TOO_MANY };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: field(form, "code").replace(/\s/g, "") });
  if (error) return { ...prev, error: "That code did not work. Use the newest one from your app." };
  revalidatePath("/account");
  return { done: `Two-step login is on. Other devices are logged out.${await quieted(who)}` };
}

export async function stopTwoStep(_prev: SecurityState, form: FormData): Promise<SecurityState> {
  const checked = await owner(form);
  if (checked.error !== undefined) return { error: checked.error };
  const { supabase, user } = checked.user, factor = codeFactor(user);
  if (!factor) return { done: "Two-step login is off." };
  const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
  if (error) { console.error("[account:two-step]", error.code, error.status); return { error: LATER }; }
  await supabase.auth.refreshSession();
  revalidatePath("/account");
  return { done: "Two-step login is off." };
}
