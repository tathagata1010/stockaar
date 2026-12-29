"use client";

import { useId, useState } from "react";
import { Check } from "lucide-react";
import { count } from "@/components/share/count";
import { sortOf } from "@/lib/ideas";
import { cn } from "@/lib/utils";

/** One box and, for people who want an answer, one more. Sent only when they press Send, with the page's address and nothing else. */
export function Tell({ label, hint, autoFocus, className }: { label: string; hint?: string; autoFocus?: boolean; className?: string }) {
  const id = useId();
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing"), [wrong, setWrong] = useState("");
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState("sending"); setWrong("");
    const said = await fetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ words: f.get("words"), email: f.get("email"), site: f.get("site"), page: location.pathname }) })
      .then(async (r) => (r.ok ? "" : ((await r.json().catch(() => ({}))) as { error?: string }).error || "That did not go through. Try again in a minute."), () => "You seem to be offline. Your words are still here.");
    if (said) { setWrong(said); setState("writing"); return; }
    count("told", { page: sortOf(location.pathname) });
    setState("sent");
  }
  if (state === "sent") return (
    <p role="status" className={cn("tile-in flex items-start gap-2.5 text-[15px] leading-relaxed", className)}>
      <Check aria-hidden className="mt-1 h-4 w-4 shrink-0" /><span>Thank you, that is on its way to the person who builds this. If you left your email, you will hear back.</span>
    </p>
  );
  return (
    <form onSubmit={send} className={className}>
      <label htmlFor={`${id}w`} className="block text-[15px] font-medium">{label}</label>
      <textarea id={`${id}w`} name="words" required minLength={3} maxLength={2000} rows={3} autoFocus={autoFocus} placeholder={hint} className="mt-2 w-full rounded-lg border border-border-strong bg-surface-1 px-3 py-2.5 text-[15px] leading-relaxed outline-none focus:border-brand" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input name="email" type="email" maxLength={254} autoComplete="email" aria-label="Your email, if you want an answer" placeholder="Your email, if you want an answer" className="h-11 min-w-0 flex-[1_1_240px] rounded-lg border border-border-strong bg-surface-1 px-3 text-sm outline-none focus:border-brand" />
        <button type="submit" disabled={state === "sending"} className="btn-brand h-11 px-5 disabled:opacity-60">{state === "sending" ? "Sending" : "Send"}</button>
      </div>
      <input name="site" tabIndex={-1} autoComplete="off" aria-hidden className="sr-only" />
      <p className="mt-2 t-caption">Goes to a person, with the address of this page and nothing else.</p>
      {wrong && <p role="alert" className="mt-2 text-sm font-medium text-danger">{wrong}</p>}
    </form>
  );
}
