"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NEXT_COOKIE, safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string } | null;

function friendlyAuthError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("rate limit") || m.includes("too many") || m.includes("limit exceeded")) {
    return "Too many attempts from your network. Wait a few minutes and try again — or use Google sign-in (no limit).";
  }
  if (m.includes("already registered") || m.includes("already exists")) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (m.includes("invalid login") || m.includes("invalid credentials")) {
    return "Email or password is incorrect.";
  }
  if (m.includes("password should be") || m.includes("weak password")) {
    return "Password is too weak. Use at least 8 characters with a mix of letters and numbers.";
  }
  return raw;
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || password.length < 8) {
    return { error: "Email and 8+ character password required." };
  }
  if (formData.get("consent") !== "on") {
    return { error: "Please confirm you are 18 or older and accept the Terms and Privacy Policy." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  });
  if (error) return { error: friendlyAuthError(error.message) };

  // If email confirmation is OFF in Supabase, signUp returns a session and user is logged in.
  // If ON, no session — user must click email link first.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/watchlist");
  }
  redirect("/auth/check-email");
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Email and password required." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.message.toLowerCase().includes("email not confirmed")) {
      return { error: "Please verify your email first. Check your inbox for the confirmation link." };
    }
    return { error: friendlyAuthError(error.message) };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function signInWithGoogle(formData: FormData) {
  // Carried in a cookie, not the redirect URL, so Supabase's allow-list still matches.
  (await cookies()).set(NEXT_COOKIE, safeNext(formData.get("next")), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600,
  });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  });
  if (error || !data.url) {
    redirect("/auth/login?error=google_oauth_failed");
  }
  redirect(data.url);
}
