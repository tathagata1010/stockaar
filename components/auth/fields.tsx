"use client";

import { useId, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { signInWithGoogle } from "@/app/auth/actions";

// suppressHydrationWarning: password managers add attributes to these before React arrives.
const box = "mt-1 w-full rounded-md border border-border bg-card px-3 py-2 outline-none focus:border-brand";

export function EmailField({ defaultValue, label = "Email", name = "email" }: { defaultValue?: string; label?: string; name?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <input id={id} name={name} type="email" required maxLength={254} autoComplete="email" defaultValue={defaultValue} suppressHydrationWarning className={box} />
    </div>
  );
}

/** Can be shown while typing, which makes long passwords much easier on a phone. */
export function PasswordField({ fresh = false, label = "Password", name = "password", hint, aside }: { fresh?: boolean; label?: string; name?: string; hint?: string; aside?: ReactNode }) {
  const [shown, setShown] = useState(false), id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="block text-sm font-medium">{label}</label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id} name={name} type={shown ? "text" : "password"} required minLength={fresh ? 10 : undefined}
          autoComplete={fresh ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false}
          aria-describedby={hint ? `${id}-hint` : undefined} suppressHydrationWarning className={`${box} pr-16`}
        />
        <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 mt-1 px-3 text-xs text-muted hover:text-fg">
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Six digits from an authenticator app. Phones offer to fill it in. */
export function CodeField({ label = "Six-digit code", autoFocus = false }: { label?: string; autoFocus?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <input id={id} name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus={autoFocus} suppressHydrationWarning className={`${box} text-lg tracking-[0.3em]`} />
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return children ? <div role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{children}</div> : null;
}

export function SubmitButton({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} suppressHydrationWarning className="w-full rounded-md bg-brand py-2 font-medium text-brand-fg disabled:opacity-60">
      {pending ? pendingLabel : label}
    </button>
  );
}

/** `again`: Google asks which account even if there is only one, for proving who is at the keyboard. */
export function GoogleForm({ next = "", again = false, children }: { next?: string; again?: boolean; children?: ReactNode }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      {again && <input type="hidden" name="again" value="1" />}
      <button type="submit" suppressHydrationWarning className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-medium hover:border-border-strong">
        <GoogleMark />Continue with Google
      </button>
      {children}
    </form>
  );
}

export const OrEmail = () => (
  <div className="my-6 flex items-center gap-3 text-xs text-muted">
    <span className="h-px flex-1 bg-border" /> or email <span className="h-px flex-1 bg-border" />
  </div>
);

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden>
      <path fill="#EA4335" d="M9 3.48c1.69 0 2.83.73 3.48 1.34l2.54-2.48C13.46.89 11.43 0 9 0 5.48 0 2.44 2.02.96 4.96l2.91 2.26C4.6 5.05 6.62 3.48 9 3.48z"/>
      <path fill="#4285F4" d="M17.64 9.2c0-.74-.06-1.28-.19-1.84H9v3.34h4.96c-.1.83-.64 2.08-1.84 2.92l2.84 2.2c1.7-1.57 2.68-3.88 2.68-6.62z"/>
      <path fill="#FBBC05" d="M3.88 10.78A5.54 5.54 0 0 1 3.58 9c0-.62.11-1.22.29-1.78L.96 4.96A9.008 9.008 0 0 0 0 9c0 1.45.35 2.82.96 4.04l2.92-2.26z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.84-2.2c-.76.53-1.78.9-3.12.9-2.38 0-4.4-1.57-5.12-3.74L.97 13.04C2.45 15.98 5.48 18 9 18z"/>
    </svg>
  );
}
