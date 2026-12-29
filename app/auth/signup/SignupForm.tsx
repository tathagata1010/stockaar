"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp, type AuthState } from "../actions";
import { EmailField, FormError, PasswordField, SubmitButton } from "@/components/auth/fields";

export function SignupForm() {
  const [state, act] = useActionState<AuthState, FormData>(signUp, null);
  return (
    <form action={act} className="space-y-4">
      <EmailField defaultValue={state?.email} />
      <PasswordField fresh hint="At least 10 characters. A short sentence works well." />
      <label className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <input type="checkbox" name="consent" required className="mt-0.5" />
        <span>
          I am 18 or older, I accept the <Link href="/terms" className="underline">Terms</Link>, and I consent to my data being used as
          described in the <Link href="/privacy" className="underline">Privacy Policy</Link>.
        </span>
      </label>
      <FormError>{state?.error}</FormError>
      <SubmitButton label="Create account" pendingLabel="Creating…" />
    </form>
  );
}
