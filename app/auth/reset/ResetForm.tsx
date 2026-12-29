"use client";

import { useActionState } from "react";
import { resetPassword, type AuthState } from "../actions";
import { FormError, PasswordField, SubmitButton } from "@/components/auth/fields";

export function ResetForm({ email }: { email: string }) {
  const [state, act] = useActionState<AuthState, FormData>(resetPassword, null);
  return (
    <form action={act} className="space-y-4">
      {/* So a password manager saves the new password under the right account. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField fresh label="New password" hint="At least 10 characters. A short sentence works well." />
      <FormError>{state?.error}</FormError>
      <SubmitButton label="Save new password" pendingLabel="Saving…" />
    </form>
  );
}
