import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth/AuthPage";
import { currentUser } from "@/lib/auth/user";
import { cameByEmailLink } from "@/lib/auth/who";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPage() {
  const who = await currentUser();
  if (who.state === "code") redirect("/auth/two-step?next=/auth/reset");
  if (who.state === "out" || !cameByEmailLink(who.me.claims)) redirect("/auth/forgot?old=1");
  return (
    <AuthPage title="Choose a new password" sub={<>For <span className="break-all">{who.me.user.email}</span>. Every device will have to log in again.</>}>
      <div className="mt-8"><ResetForm email={who.me.user.email ?? ""} /></div>
    </AuthPage>
  );
}
