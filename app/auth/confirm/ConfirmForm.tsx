"use client";

import { useActionState } from "react";
import { openEmailLink, type AuthState } from "../actions";
import { FormError, SubmitButton } from "@/components/auth/fields";

export function ConfirmForm({ token, type, label }: { token: string; type: string; label: string }) {
  const [state, act] = useActionState<AuthState, FormData>(openEmailLink, null);
  return (
    <form action={act} className="space-y-4">
      <input type="hidden" name="token_hash" value={token} />
      <input type="hidden" name="type" value={type} />
      <FormError>{state?.error}</FormError>
      <SubmitButton label={label} pendingLabel="One moment…" />
    </form>
  );
}
