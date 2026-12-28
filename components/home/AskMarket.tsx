"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Loader2, Mic, Search, Square } from "lucide-react";
import { hear, SPELL, tell } from "@/lib/ask-event";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";

type Answer = { params: Record<string, string>; rules: string[]; missing: string[]; hits?: string[]; stock?: string; scan?: { id: string } };
type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Ear = { lang: string; interimResults: boolean; start: () => void; stop: () => void; abort: () => void; onresult: (e: Heard) => void; onend: () => void; onerror: (e: { error: string }) => void };
const earOf = (): (new () => Ear) | null => { const w = window as unknown as Record<string, new () => Ear>; return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null; };

const REST = "Ask in English, हिन्दी or Hinglish";
const LANG = "stockaar:voice:v1";

/**
 * The question box on the home page. While nobody is typing it spells out what the picture
 * beside it is asking; a question of your own gathers the dots that answer it.
 */
export function AskMarket() {
  const router = useRouter();
  const [q, setQ] = useState(""), [demo, setDemo] = useState<{ id: string; text: string; shown: number } | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [answer, setAnswer] = useState<Answer | null>(null);
  const [voice, setVoice] = useState(false), [ear, setEar] = useState<Ear | null>(null), [hindi, setHindi] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVoice(earOf() !== null);
    try { setHindi(localStorage.getItem(LANG) === "hi-IN"); } catch { /* storage is off */ }
    return hear("stockaar:asking", ({ id, text, spell }) => {
      setDemo(text ? { id, text, shown: spell ? 0 : [...text].length } : null);
      // Another question was picked by hand, so the last answer no longer belongs here.
      if (!spell && text) { setQ(""); setAnswer(null); setError(""); }
    });
  }, []);
  useEffect(() => {
    if (!demo || demo.shown >= [...demo.text].length) return;
    const t = setTimeout(() => setDemo((d) => d && { ...d, shown: d.shown + 1 }), SPELL);
    return () => clearTimeout(t);
  }, [demo]);

  async function ask(text: string) {
    const query = text.trim();
    if (busy) return;
    if (query.length < 2) { if (!demo || !tell("stockaar:choose", { id: demo.id })) input.current?.focus(); return; }
    setBusy(true); setError(""); setAnswer(null);
    let leaving = false;
    try {
      const res = await fetch("/api/screener/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: query, hits: true }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error);
      const a = body.data as Answer;
      if (a.stock) { leaving = true; router.push(`/stock/${encodeURIComponent(a.stock)}`); return; }
      const href = a.scan ? `/scans/${a.scan.id}` : `/screener?${new URLSearchParams(a.params)}`;
      if (a.hits?.length && !tell("stockaar:answered", { symbols: a.hits, href })) { leaving = true; router.push(href); return; }
      setAnswer(a);
      input.current?.blur();
    } catch (e) {
      setError((e as Error).message || "Could not read that. Check your connection and try again.");
    } finally { if (!leaving) setBusy(false); }
  }

  function listen(inHindi: boolean) {
    const Make = earOf();
    if (!Make) return;
    ear?.abort();
    const e = new Make();
    let said = "";
    e.lang = inHindi ? "hi-IN" : "en-IN"; e.interimResults = true;
    e.onresult = (r) => { said = Array.from(r.results).map((x) => x[0].transcript).join(" "); setQ(said); };
    e.onerror = ({ error: why }) => { if (why === "not-allowed") setError("Your browser is keeping the microphone off for this site. You can allow it from the address bar."); };
    // An ear that was replaced by one in the other language must not switch the new one off.
    e.onend = () => setEar((now) => { if (now === e) { if (said) void ask(said); return null; } return now; });
    setHindi(inHindi); setError(""); setAnswer(null); setQ("");
    try { localStorage.setItem(LANG, e.lang); } catch { /* storage is off */ }
    setEar(e);
    e.start();
  }

  const none = answer && !answer.hits?.length, advice = answer?.missing.some((m) => /buy or sell/i.test(m));
  const rest = demo ? [...demo.text].slice(0, demo.shown).join("") : REST;
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex items-center rounded-2xl border border-border-strong bg-card p-1.5 shadow-[var(--e-3)] focus-within:border-brand">
        <Search aria-hidden className="ml-3 h-5 w-5 shrink-0 text-mark" />
        <div className="relative min-w-0 flex-1">
          <input
            ref={input}
            value={q}
            onChange={(e) => { setQ(e.target.value); setError(""); }}
            maxLength={300}
            enterKeyHint="search"
            aria-label="Ask for stocks in your own words, or name a company"
            className="h-12 w-full bg-transparent px-3 text-base sm:text-lg"
            style={{ outline: "none" }}
          />
          {!q && <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 right-1 flex items-center overflow-hidden whitespace-nowrap text-base t-muted sm:text-lg">{ear ? "Listening…" : rest}{demo && !ear && <span className="caret ml-0.5 h-5 w-0.5 bg-mark" />}</span>}
        </div>
        {voice && (
          <button type="button" onClick={() => (ear ? ear.stop() : listen(hindi))} aria-label={ear ? "Stop listening" : "Ask by voice"} className={cn("flex h-12 w-11 shrink-0 items-center justify-center rounded-xl", ear ? "text-danger" : "t-mid hover:text-fg")}>{ear ? <Square className="h-4 w-4 animate-pulse" fill="currentColor" /> : <Mic className="h-5 w-5" />}</button>
        )}
        <button type="submit" disabled={busy} aria-label="Ask" className="btn-brand !h-12 !w-12 shrink-0 !rounded-xl !p-0">{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" strokeWidth={2.5} />}</button>
      </form>

      <div aria-live="polite" className="text-sm">
        {ear && <p className="mt-3 flex items-center gap-2 t-mid">Speak now, in<span className="seg">{[false, true].map((h) => <button key={String(h)} type="button" aria-pressed={hindi === h} onClick={() => listen(h)}>{h ? "हिन्दी" : "English"}</button>)}</span></p>}
        {error && <p className="mt-3 text-danger">{error}</p>}
        {answer && (
          <div className="sheet-in mt-3">
            {answer.rules.length > 0 && <p className="flex flex-wrap items-center gap-1.5"><span className="t-muted">We looked for</span>{answer.rules.map((r) => <span key={r} className="rounded-full border border-border bg-card px-2.5 py-0.5 font-medium">{r}</span>)}</p>}
            {answer.missing.length > 0 && <p className="mt-2 t-mid">{advice ? `${APP_NAME} does not say what to buy or sell. Describe the kind of company you want to read about instead.` : `Left out, because we cannot filter by it yet: ${answer.missing.join(", ")}.`}</p>}
            {none && !advice && <p className="mt-2 t-mid">{answer.rules.length ? "No company passes all of that today." : "Nothing in that could be turned into a filter. Try a theme such as defence, a size, or “low debt”."}</p>}
            {answer.rules.length > 0 && <Link href={answer.scan ? `/scans/${answer.scan.id}` : `/screener?${new URLSearchParams(answer.params)}`} className="group mt-2 inline-flex items-center gap-1 font-medium">{none ? (answer.scan ? "See the rule" : "Change the rules") : `See ${answer.hits!.length === 1 ? "it" : `all ${answer.hits!.length}`} with every figure`}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>}
          </div>
        )}
      </div>
    </div>
  );
}
