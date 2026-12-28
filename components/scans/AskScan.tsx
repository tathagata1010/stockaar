"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { APP_NAME } from "@/lib/constants";

const EXAMPLES = ["Defence stocks where management expects strong growth", "कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है", "sasti railway stocks jinka profit badh raha hai", "Buffett-style quality"];

type Answer = { params: Record<string, string>; rules: string[]; missing: string[]; stock?: string; scan?: { id: string } };

/** Type a scan in plain words. The filters it picked are always shown, so nothing is hidden. */
export function AskScan({ examples = true }: { examples?: boolean }) {
  const router = useRouter();
  const onScreener = usePathname() === "/screener";
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);

  async function ask(text: string) {
    const query = text.trim();
    if (busy || query.length < 3) return;
    setQ(query);
    setBusy(true);
    setError("");
    setAnswer(null);
    try {
      const res = await fetch("/api/screener/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: query }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error);
      const data = body.data as Answer;
      if (data.stock) { router.push(`/stock/${encodeURIComponent(data.stock)}`); return; }
      if (data.scan) { router.push(`/scans/${data.scan.id}`); return; }
      setAnswer(data);
      // A new question replaces the old one. Leaving earlier filters on would show an answer to something else.
      const filters = new URLSearchParams(data.params).toString();
      if (filters || onScreener) router.push(filters ? `/screener?${filters}` : "/screener", { scroll: false });
    } catch (e) {
      setError((e as Error).message || "Could not read that. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  // The search box in the header passes a sentence on as ?ask=.
  const asked = useRef(false);
  useEffect(() => {
    const words = onScreener && !asked.current && new URLSearchParams(window.location.search).get("ask");
    if (words) { asked.current = true; void ask(words); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={300}
            aria-label="Describe the stocks you are looking for"
            placeholder="Describe the stocks you want, in English or Hindi"
            className="h-11 w-full rounded-md border border-border-strong bg-card pl-9 pr-3 text-base outline-none focus:border-brand"
          />
        </div>
        <button type="submit" disabled={busy || q.trim().length < 3} className="btn-brand h-11 disabled:opacity-50">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Find
        </button>
      </form>
      <div aria-live="polite" className="text-sm">
        {error && <p className="mt-2 text-danger">{error}</p>}
        {answer && answer.rules.length > 0 && <p className="mt-2 t-mid">Showing: <span className="font-medium text-fg">{answer.rules.join(", ")}</span>.{onScreener && " Change any of it below."}</p>}
        {answer && answer.missing.length > 0 && (
          <p className="mt-1 t-mid">
            {answer.missing.some((m) => /buy or sell/i.test(m))
              ? `${APP_NAME} does not say what to buy or sell. Describe the kind of company you want to read about instead.`
              : `Left out, because we cannot filter by it yet: ${answer.missing.join(", ")}.`}
          </p>
        )}
        {answer && !answer.rules.length && (
          <p className="mt-1 t-mid">
            {!answer.missing.length && "Nothing in that could be turned into a filter. "}
            {onScreener && "All stocks are shown below. "}Try naming a theme such as defence or solar, a size, or something like &ldquo;low debt&rdquo;.
          </p>
        )}
      </div>
      {examples && !answer && !error && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm t-muted">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => ask(e)} disabled={busy} className="text-left underline-offset-4 hover:text-fg hover:underline">{e}</button>
          ))}
        </p>
      )}
    </div>
  );
}
