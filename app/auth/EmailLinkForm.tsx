"use client";

import { useActionState } from "react";
import { forgotPassword, resendConfirmation, type AuthState } from "./actions";
import { EmailField, FormError, SubmitButton } from "@/components/auth/fields";

/** Asks for a link by email: to confirm an address, or to choose a new password. */
export function EmailLinkForm({ what, email }: { what: "confirm" | "reset"; email?: string }) {
  const [state, act] = useActionState<AuthState, FormData>(what === "confirm" ? resendConfirmation : forgotPassword, null);
  return (
    <form action={act} className="space-y-4">
      <EmailField defaultValue={state?.email ?? email} />
      <FormError>{state?.error}</FormError>
      <SubmitButton label={what === "confirm" ? "Send it again" : "Send the link"} pendingLabel="Sending…" />
    </form>
  );
}
