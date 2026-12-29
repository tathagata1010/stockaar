import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/AuthPage";
import { LogOutForm } from "@/components/auth/LogOutForm";
import { currentUser } from "@/lib/auth/user";
import { CONTACT_EMAIL } from "@/lib/constants";
import { safeNext } from "@/lib/safe-next";
import { CodeForm } from "./CodeForm";

export const metadata: Metadata = { title: "Enter your code" };

export default async function TwoStepPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next), who = await currentUser();
  if (who.state === "out") redirect(`/auth/login?next=${encodeURIComponent(next)}`);
  if (who.state === "in") redirect(next);
  return (
    <AuthPage title="Enter your code" sub="Open your authenticator app and type the six digits it shows.">
      <div className="mt-8"><CodeForm next={next} /></div>
      <p className="mt-6 text-sm text-muted">Lost your phone? Add your saved setup key to an authenticator app on another one. Without the key, write to <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{CONTACT_EMAIL}</a>.</p>
      <LogOutForm className="mt-4"><button type="submit" className="text-sm font-medium underline underline-offset-4">Log out</button></LogOutForm>
    </AuthPage>
  );
}
