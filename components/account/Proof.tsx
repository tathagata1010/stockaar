"use client";

import { CodeField, GoogleForm, PasswordField } from "@/components/auth/fields";

/** What this account can show to prove who is at the keyboard. */
export type Owner = { password: boolean; twoStep: boolean; recent: boolean };

/** Someone who only uses Google proves it by logging in again; the form comes after that. */
export const needsGoogle = (o: Owner) => !o.password && !o.recent;

export function GoogleAgain() {
  return (
    <div className="max-w-sm">
      <p className="mb-3 text-sm text-muted">Continue with Google once more, so we know it is you. Then open this again.</p>
      <GoogleForm next="/account" again />
    </div>
  );
}

export function ProofFields({ owner }: { owner: Owner }) {
  if (!owner.password) return null;
  return (
    <>
      <PasswordField label="Current password" name="current" />
      {owner.twoStep && <CodeField label="Code from your app" />}
    </>
  );
}
