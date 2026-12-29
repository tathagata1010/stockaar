"use client";

import { useActionState, useState, type ReactNode } from "react";
import { changeEmail, changePassword, finishTwoStep, startTwoStep, stopTwoStep, type SecurityState } from "@/app/(app)/account/actions";
import { signOutEverywhere } from "@/app/auth/actions";
import { CodeField, EmailField, FormError, PasswordField, SubmitButton } from "@/components/auth/fields";
import { GoogleAgain, needsGoogle, ProofFields, type Owner } from "./Proof";

type Action = (prev: SecurityState, form: FormData) => Promise<SecurityState>;

export function SecurityCard({ email, owner }: { email: string; owner: Owner }) {
  return (
    <section id="security" className="card p-4 sm:p-5">
      <h2 className="t-h2">Sign-in and security</h2>
      <div className="mt-2 divide-y divide-border">
        <Row title="Password" now={owner.password ? "Change" : "Add one"}>
          <Form act={changePassword} owner={owner} label={owner.password ? "Change password" : "Add password"}>
            <PasswordField fresh label="New password" hint="At least 10 characters. A short sentence works well." />
          </Form>
        </Row>
        <Row title="Email" now="Change">
          <p className="mb-4 break-all text-sm text-muted">Now {email}</p>
          <Form act={changeEmail} owner={owner} label="Send the links"><EmailField label="New email" /></Form>
        </Row>
        <Row title="Two-step login" now={owner.twoStep ? "On" : "Off"}>
          <TwoStep owner={owner} />
        </Row>
        <Row title="Logged-in devices" now="Log out">
          <p className="mb-4 text-sm text-muted">Log out on every phone and computer, this one too. Do this if you lost a device or used a shared one.</p>
          <form className="max-w-sm" action={async () => { await signOutEverywhere().catch(() => {}); window.location.assign("/auth/login?notice=everywhere"); }}>
            <SubmitButton label="Log out everywhere" pendingLabel="Logging out…" />
          </form>
        </Row>
      </div>
    </section>
  );
}

function Row({ title, now, children }: { title: string; now: string; children: ReactNode }) {
  return (
    <details className="group py-1">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="font-medium">{title}</span>
        <span className="flex items-center gap-2 text-muted">{now}<span aria-hidden className="transition-transform group-open:rotate-90">›</span></span>
      </summary>
      <div className="pb-5 pt-2">{children}</div>
    </details>
  );
}

function Form({ act, owner, label, children }: { act: Action; owner: Owner; label: string; children: ReactNode }) {
  const [state, run] = useActionState<SecurityState, FormData>(act, null);
  if (state?.done) return <p role="status" className="text-sm">{state.done}</p>;
  if (needsGoogle(owner)) return <GoogleAgain />;
  return (
    <form action={run} className="max-w-sm space-y-4">
      {children}
      <ProofFields owner={owner} />
      <FormError>{state?.error}</FormError>
      <SubmitButton label={label} pendingLabel="One moment…" />
    </form>
  );
}

/** Turning it on or off swaps one form for the other, so what happened is kept up here. */
function TwoStep({ owner }: { owner: Owner }) {
  const [done, setDone] = useState("");
  const kept = (act: Action): Action => async (prev, form) => {
    const state = await act(prev, form);
    if (state?.done) setDone(state.done);
    return state;
  };
  if (done) return <p role="status" className="text-sm">{done}</p>;
  return owner.twoStep
    ? <Form act={kept(stopTwoStep)} owner={owner} label="Turn off"><p className="text-sm text-muted">Your password alone will be enough to log in.</p></Form>
    : <TurnOn owner={owner} finish={kept(finishTwoStep)} />;
}

function TurnOn({ owner, finish }: { owner: Owner; finish: Action }) {
  const [asked, ask] = useActionState<SecurityState, FormData>(startTwoStep, null);
  const [checked, check] = useActionState<SecurityState, FormData>(finish, null);
  const [copied, setCopied] = useState(false);
  const setup = asked?.setup;
  if (needsGoogle(owner)) return <GoogleAgain />;
  if (!setup) {
    return (
      <form action={ask} className="max-w-sm space-y-4">
        <p className="text-sm text-muted">Logging in will also need a code from an app on your phone, such as Google Authenticator. Someone with your password still cannot get in.</p>
        <ProofFields owner={owner} />
        <FormError>{asked?.error}</FormError>
        <SubmitButton label="Set it up" pendingLabel="One moment…" />
      </form>
    );
  }
  return (
    <div className="max-w-sm space-y-4 text-sm">
      <p>1. Scan this with your authenticator app, or type the key into it.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the server for this one setup */}
      <img src={setup.picture} alt="Code to scan with your authenticator app" width={180} height={180} className="rounded-md border border-border bg-white p-2" />
      <button type="button" onClick={() => void navigator.clipboard?.writeText(setup.key).then(() => setCopied(true), () => {})} className="block w-full rounded-md border border-border px-3 py-2 text-left">
        <span className="block break-all font-mono">{setup.key}</span>
        <span className="mt-1 block text-xs text-muted">{copied ? "Copied" : "Tap to copy"}</span>
      </button>
      <p>2. Keep the key somewhere safe. It is your way back in if you lose this phone.</p>
      <form action={check} className="space-y-4">
        <input type="hidden" name="factor" value={setup.id} />
        <CodeField label="3. Type the code the app shows" />
        <FormError>{checked?.error}</FormError>
        <SubmitButton label="Turn on" pendingLabel="Checking…" />
      </form>
    </div>
  );
}
