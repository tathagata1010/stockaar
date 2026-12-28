"use client";

import { useState, type FormEvent } from "react";
import { GoogleAgain, needsGoogle, ProofFields, type Owner } from "@/components/account/Proof";

export function DataControls({ owner }: { owner: Owner }) {
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const typed = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm, password: typed.get("current") ?? undefined, code: typed.get("code") ?? undefined }),
      });
      if (res.ok) {
        window.location.href = "/";
        return;
      }
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not delete your account. Try again.");
    } catch {
      setError("Network error. Try again.");
    }
    setBusy(false);
  }

  return (
    <section className="card p-4 sm:p-5">
      <h2 className="t-h2">Your data</h2>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Download everything linked to your account as a JSON file.</p>
        <a href="/api/account/export" className="btn-ghost">Export my data</a>
      </div>
      <details className="mt-4 border-t border-border pt-4">
        <summary className="cursor-pointer text-sm font-medium text-danger">Delete my account</summary>
        <p className="mt-3 text-sm text-muted">
          This permanently deletes your account, watchlist, alerts, portfolio checks, chats and newsletter
          subscription. It cannot be undone.
        </p>
        {needsGoogle(owner) ? <div className="mt-4"><GoogleAgain /></div> : (
        <form onSubmit={remove} className="mt-4 max-w-sm space-y-4">
        <ProofFields owner={owner} />
        <label className="block text-sm">
          Type DELETE to confirm
          <input
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
            className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 outline-none focus:border-danger"
          />
        </label>
        <button
          type="submit"
          disabled={busy || confirm !== "DELETE"}
          className="rounded-md border border-danger/50 px-4 py-2 text-sm font-medium text-danger disabled:opacity-50"
        >
          {busy ? "Deleting…" : "Permanently delete"}
        </button>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </form>
        )}
      </details>
    </section>
  );
}
