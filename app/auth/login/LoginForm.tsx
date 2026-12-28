"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type AuthState } from "../actions";
import { EmailField, FormError, PasswordField, SubmitButton } from "@/components/auth/fields";

export function LoginForm({ next }: { next: string }) {
  const [state, act] = useActionState<AuthState, FormData>(signIn, null);
  return (
    <form action={act} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <EmailField defaultValue={state?.email} />
      <PasswordField aside={<Link href="/auth/forgot" className="text-xs text-accent">Forgot password?</Link>} />
      {state?.error && <FormError>{state.error}{state.unconfirmed && <> <Link href="/auth/check-email" className="underline">Send it again</Link></>}</FormError>}
      <SubmitButton label="Log in" pendingLabel="Logging in…" />
    </form>
  );
}
