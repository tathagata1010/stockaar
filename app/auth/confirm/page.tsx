import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/AuthPage";
import { ConfirmForm } from "./ConfirmForm";

export const metadata: Metadata = { title: "One more tap" };

const WORDS: Record<string, { title: string; sub: string; button: string }> = {
  email: { title: "Confirm your email", sub: "One tap and your account is ready.", button: "Confirm and log in" },
  recovery: { title: "Reset your password", sub: "Continue to choose a new one.", button: "Continue" },
  email_change: { title: "Confirm your new email", sub: "One tap to confirm this address.", button: "Confirm" },
};
WORDS.signup = WORDS.email;

/** Where the links in our emails lead. Works on any device, unlike a link that must open in the browser that asked for it. */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[] }> }) {
  const { token_hash: token, type } = await searchParams;
  if (typeof token !== "string" || typeof type !== "string" || !Object.hasOwn(WORDS, type)) redirect("/auth/login?notice=link");
  const words = WORDS[type];
  return (
    <AuthPage title={words.title} sub={words.sub}>
      <div className="mt-8"><ConfirmForm token={token} type={type} label={words.button} /></div>
    </AuthPage>
  );
}
