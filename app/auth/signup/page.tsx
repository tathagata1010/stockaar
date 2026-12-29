import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage } from "@/components/auth/AuthPage";
import { GoogleForm, OrEmail } from "@/components/auth/fields";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Create your account" };

export default function SignupPage() {
  return (
    <AuthPage title="Create your account" sub="Track 15 stocks free. No card required.">
      <div className="mt-8">
        <GoogleForm>
          <p className="mt-2 text-center text-xs text-muted">
            By continuing you confirm you are 18 or older and accept the{" "}
            <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.
          </p>
        </GoogleForm>
      </div>
      <OrEmail />
      <SignupForm />
      <p className="mt-6 text-center text-sm text-muted">Already have an account? <Link href="/auth/login" className="font-medium text-fg underline underline-offset-4">Log in</Link></p>
    </AuthPage>
  );
}
