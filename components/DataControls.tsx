"use client";

import { useState } from "react";

export function DataControls() {
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm }),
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
    <section className="rounded-2xl border border-border bg-card p-6">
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
        <label className="mt-3 block text-sm">
          Type DELETE to confirm
          <input
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
            className="mt-1 block w-full max-w-xs rounded-md border border-border bg-card px-3 py-2 outline-none focus:border-danger"
          />
        </label>
        <button
          type="button"
          onClick={remove}
          disabled={busy || confirm !== "DELETE"}
          className="mt-3 rounded-md border border-danger/50 px-4 py-2 text-sm font-medium text-danger disabled:opacity-50"
        >
          {busy ? "Deleting…" : "Permanently delete"}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </details>
    </section>
  );
}
