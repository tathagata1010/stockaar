import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage, Notice } from "@/components/auth/AuthPage";
import { GoogleForm, OrEmail } from "@/components/auth/fields";
import { APP_NAME } from "@/lib/constants";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, string> = {
  google: "Google sign-in did not finish. Try again, or use your email.",
  link: "That link has expired or was already used. Log in, or ask for a new one.",
  half: "One more step: open the link we sent to your other email address too.",
  changed: "Your password is changed. Log in with the new one.",
  everywhere: "You are logged out on every device.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; notice?: string | string[] }> }) {
  const q = await searchParams, next = safeNext(q.next, "");
  const notice = typeof q.notice === "string" && Object.hasOwn(NOTICES, q.notice) ? NOTICES[q.notice] : null;
  return (
    <AuthPage title="Welcome back" sub={`Log in to your ${APP_NAME} account.`}>
      {notice && <Notice>{notice}</Notice>}
      <div className="mt-8"><GoogleForm next={next} /></div>
      <OrEmail />
      <LoginForm next={next} />
      <p className="mt-6 text-center text-sm text-muted">New here? <Link href="/auth/signup" className="font-medium text-fg underline underline-offset-4">Create an account</Link></p>
    </AuthPage>
  );
}
