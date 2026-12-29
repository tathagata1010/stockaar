import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AuthPage, Notice } from "@/components/auth/AuthPage";
import { PENDING_COOKIE } from "@/lib/safe-next";
import { EmailLinkForm } from "../EmailLinkForm";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const email = (await cookies()).get(PENDING_COOKIE)?.value, { sent } = await searchParams;
  return (
    <AuthPage title="Check your email" back={{ href: "/auth/login", label: "Back to login" }}
      sub={<>We sent a link{email && <> to <span className="break-all text-fg">{email}</span></>}. Open it to finish creating your account.</>}>
      {sent && <Notice>Sent again. It can take a few minutes to arrive.</Notice>}
      <p className="mt-6 text-sm text-muted">Nothing there? Look in spam. If you already have an account, no email is sent: log in instead, or reset your password.</p>
      <div className="mt-6"><EmailLinkForm what="confirm" email={email} /></div>
    </AuthPage>
  );
}
