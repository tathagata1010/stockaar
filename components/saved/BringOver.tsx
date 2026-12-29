"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { letAllGo, letGo, useKept } from "@/components/saved/store";
import { useSession } from "@/components/useSession";
import { Faces } from "@/components/ui/Visuals";
import { toast } from "@/lib/toast";

/** On an account's watchlist: what was saved on this phone before logging in, moved over only when asked. */
export function BringOver({ have }: { have: string[] }) {
  const kept = useKept(), { email } = useSession(), router = useRouter(), [busy, setBusy] = useState(false);
  const left = (kept ?? []).filter((k) => !have.includes(k.s));
  if (!email || !left.length) return null;
  const many = left.length === 1 ? "company" : "companies";
  async function bring() {
    setBusy(true);
    let done = 0, why = "";
    // The oldest first, so that the account's list ends in the same order.
    for (const k of [...left].reverse()) {
      const res = await fetch("/api/watchlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symbol: k.s, exchange: k.x }) }).catch(() => null);
      if (res?.ok || res?.status === 409) { letGo(k.s); done++; } else { why = (await res?.json().catch(() => null))?.error ?? "No connection."; break; }
    }
    setBusy(false);
    if (done) { toast.success(`${done} added to your account`); router.refresh(); }
    if (why) toast.warn("Not all of them fitted", why);
  }
  return (
    <section className="card mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
      <Faces symbols={left.slice(0, 4).map((k) => k.s)} />
      <p className="min-w-0 flex-1 basis-48 text-sm"><span className="block font-medium">{left.length} {many} saved on this phone</span><span className="t-mid">From before you logged in. Add {left.length === 1 ? "it" : "them"} to your account?</span></p>
      <span className="flex flex-1 gap-2 sm:flex-none"><button type="button" disabled={busy} onClick={bring} className="btn-brand !min-h-11 flex-1 disabled:opacity-60">{busy ? "Adding…" : "Add to my account"}</button><button type="button" disabled={busy} onClick={letAllGo} className="btn-ghost !min-h-11">Forget</button></span>
    </section>
  );
}
