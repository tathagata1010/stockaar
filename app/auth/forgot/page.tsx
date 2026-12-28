import type { Metadata } from "next";
import { AuthPage, Notice } from "@/components/auth/AuthPage";
import { EmailLinkForm } from "../EmailLinkForm";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string; old?: string }> }) {
  const { sent, old } = await searchParams;
  return (
    <AuthPage title={sent ? "Check your email" : "Reset your password"} back={{ href: "/auth/login", label: "Back to login" }}
      sub={sent ? "If that address has an account, a link to choose a new password is on its way." : "Enter your email and we will send you a link to choose a new one."}>
      {old && <Notice>That link has expired or was already used. Ask for a new one.</Notice>}
      {sent && <p className="mt-6 text-sm text-muted">Nothing after a few minutes? Look in spam, or check the address and try again.</p>}
      <div className="mt-8"><EmailLinkForm what="reset" /></div>
    </AuthPage>
  );
}
