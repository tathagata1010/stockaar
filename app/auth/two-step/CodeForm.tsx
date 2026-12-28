"use client";

import { useActionState } from "react";
import { enterCode, type AuthState } from "../actions";
import { CodeField, FormError, SubmitButton } from "@/components/auth/fields";

export function CodeForm({ next }: { next: string }) {
  const [state, act] = useActionState<AuthState, FormData>(enterCode, null);
  return (
    <form action={act} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <CodeField autoFocus />
      <FormError>{state?.error}</FormError>
      <SubmitButton label="Continue" pendingLabel="Checking…" />
    </form>
  );
}
