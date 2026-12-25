"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Check, Equal, Lock, Search, Share2, X } from "lucide-react";
import { DotStage, Tags, Words } from "@/components/anim/DotStage";
import { still } from "@/components/anim/canvas";
import { today } from "@/components/desk/useDesk";
import { pictureOf } from "@/components/film/picture";
import { StockLogo } from "@/components/StockLogo";
import { CountBars } from "@/components/ui/Visuals";
import { asHive, asRing, type Look } from "@/lib/dots";
import { isOver, isRiddleDay, numberOf, runOf, shareText, SKIPPED, stillFit, TRIES, type Answer, type Guess, type Known, type Played, type Riddle as Clues } from "@/lib/riddle";
import { DOTS } from "@/lib/story";
import { cn } from "@/lib/utils";

const KEY = "stockaar:riddle:v1";
function readPlayed(): Played { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
function keep(all: Played) { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).sort().slice(-90)))); } catch { /* storage is off */ } }
const ask = async <T,>(query: string): Promise<T | null> => fetch(`/api/riddle?${query}`).then(async (r) => (r.ok ? ((await r.json()).data as T) : null)).catch(() => null);
const dayName = (d: string) => new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Guess the day's company from its own figures. Everything played stays in this browser. */
export function Riddle({ pool, first }: { pool: Known[]; /** The day asked for in the link, or today's. */ first: string }) {
  const [day, setDay] = useState(first), [riddle, setRiddle] = useState<Clues | null | undefined>(), [played, setPlayed] = useState<Played>({}), [at, setAt] = useState(0), [busy, setBusy] = useState(false), [note, setNote] = useState<string | null>(null);
  const mine = played[day], guesses = useMemo(() => mine?.g ?? [], [mine]), over = isOver(guesses), skips = guesses.filter((g) => !g.s).length, won = guesses.some((g) => g.right), answer = mine?.answer;
  const clues = riddle?.day === day ? riddle.clues : undefined, open = clues ? Math.min(clues.length, over ? clues.length : guesses.length + 1) : 0;

  useEffect(() => { setPlayed(readPlayed()); if (first > today() || !isRiddleDay(first, today())) setDay(today()); }, [first]);
  useEffect(() => {
    let gone = false;
    setRiddle(undefined); setNote(null);
    void ask<Clues>(`d=${day}`).then((r) => { if (!gone) setRiddle(r); });
    return () => { gone = true; };
  }, [day]);
  // A new day, or one played before, opens at its latest picture.
  const settled = useRef(""), stage = useRef<HTMLElement>(null);
  useEffect(() => { if (!clues || settled.current === day) return; settled.current = day; const g = readPlayed()[day]?.g ?? []; setAt(isOver(g) ? clues.length : Math.min(clues.length - 1, g.length)); }, [clues, day]);

  const save = useCallback((g: Guess[], a?: Answer) => { const all = { ...readPlayed(), [day]: { g, ...(a && { answer: a }) } }; keep(all); setPlayed(all); }, [day]);
  // The answer is asked for only when the game is over.
  useEffect(() => { if (over && !answer) void ask<Answer>(`d=${day}&end=1`).then((a) => { if (a) save(guesses, a); }); }, [over, answer, day, guesses, save]);

  const take = async (symbol: string | null) => {
    if (busy || over || !clues) return;
    setBusy(true); setNote(null);
    const got = symbol ? await ask<Guess>(`d=${day}&g=${encodeURIComponent(symbol)}`) : SKIPPED;
    setBusy(false);
    if (!got) return setNote("That guess did not go through, and was not counted. Try again.");
    const g = [...guesses, got];
    save(g, got.right ? { s: got.s, n: got.n, sec: got.sec } : undefined);
    setAt(isOver(g) ? clues.length : Math.min(clues.length - 1, g.length));
    // On a phone the clues are above the guesses, so the new one is brought back into view.
    if ((stage.current?.getBoundingClientRect().top ?? 0) < 0) stage.current?.scrollIntoView({ block: "start", behavior: still() ? "instant" : "smooth" });
  };
  const fit = useMemo(() => (guesses.length ? stillFit(pool, guesses) : pool), [pool, guesses]);
  const scene = clues?.[at], end = !!clues && at >= clues.length;
  const place = useCallback((w: number, h: number): Look[] => (end ? asRing([won ? "up" : "soft"], DOTS, w / 2, h / 2, Math.min(118, h * 0.4)) : scene ? pictureOf(scene, w, h).looks : asHive(DOTS, w, h, (n) => (["d1", "d2", "d3", "d4", "soft"] as const)[n % 5])), [scene, end, won]);
  const key = `${day}:${clues ? at : "wait"}`, run = runOf(played, today()), done = Object.values(played).filter((p) => isOver(p.g)), solved = done.filter((p) => p.g.some((g) => g.right));
  const earlier = Array.from({ length: 6 }, (_, i) => new Date(Date.parse(today()) - i * 86_400_000).toISOString().slice(0, 10)).filter((d) => isRiddleDay(d, today()));

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section ref={stage} aria-label="Clues" className="card flex min-w-0 scroll-mt-20 flex-col p-4 sm:p-6">
          <div role="group" aria-label="Clue" className="flex items-center gap-1.5">
            {Array.from({ length: clues?.length ?? TRIES }, (_, i) => (
              <button key={i} type="button" disabled={i >= open} onClick={() => setAt(i)} aria-pressed={i === at} aria-label={i < open ? `Clue ${i + 1}` : `Clue ${i + 1}, not open yet`}
                className={cn("grid h-11 min-w-0 flex-1 place-items-center rounded-md text-sm font-medium tabular-nums transition-colors", i === at ? "bg-brand text-brand-fg" : i < open ? "bg-bg-2 hover:bg-border" : "border border-dashed border-border-strong t-muted")}>
                {i < open ? i + 1 : <Lock className="h-3.5 w-3.5" />}
              </button>
            ))}
            {over && <button type="button" onClick={() => setAt(clues!.length)} aria-pressed={end} className={cn("h-11 flex-[1.6] rounded-md text-sm font-medium", end ? "bg-brand text-brand-fg" : "bg-bg-2")}>Answer</button>}
          </div>
          <h2 aria-live="polite" className="mt-4 min-h-[3.75rem] text-2xl font-semibold leading-tight tracking-tight">
            {end ? (answer ? <Words text={won ? `It is ${answer.n}` : `It was ${answer.n}`} /> : "") : scene ? <Words text={scene.says} /> : riddle === null ? "The clues did not load" : <span className="sr-only">Loading</span>}
          </h2>
          <div className="relative mt-2 h-[290px] sm:h-[340px]">
            <DotStage scene={key} place={place} pace={scene?.kind === "year" ? "sweep" : "swarm"} thread={scene?.kind === "year"} alive={riddle === undefined} className="absolute inset-0">
              {({ w, h }) => end ? answer && (
                <Link href={`/stock/${encodeURIComponent(answer.s)}`} className="arrive absolute left-1/2 top-1/2 -ml-20 -mt-14 flex h-28 w-40 flex-col items-center justify-center gap-2 text-center" style={{ animationDelay: "700ms" }}><StockLogo symbol={answer.s} size="lg" /><span className="text-xs t-muted">{answer.sec}</span></Link>
              ) : scene && <Tags id={key} delay={scene.kind === "year" ? 1300 : 900} {...(({ tags, rule }) => ({ tags, rule }))(pictureOf(scene, w, h))} />}
            </DotStage>
          </div>
          <p key={key} className="arrive mt-2 min-h-[2.5rem] text-sm leading-snug t-mid" style={{ animationDelay: "500ms" }}>
            {end ? (won ? `${guesses.length === 1 ? "Solved at the first try" : `Solved with ${guesses.length} of ${TRIES} tries`}. A new company comes at midnight.` : "Not this time. A new company comes at midnight.") : scene?.note}
            {riddle === null && <button type="button" onClick={() => { setRiddle(undefined); void ask<Clues>(`d=${day}`).then(setRiddle); }} className="font-medium text-fg underline underline-offset-4">Try again</button>}
          </p>
        </section>

        <section aria-label="Your guesses" className="card flex min-w-0 flex-col p-4 sm:p-6">
          <div className="flex items-baseline justify-between gap-3"><h2 className="t-h3">No. {numberOf(day)}</h2><p className="text-sm tabular-nums t-muted">{over ? dayName(day) : `${TRIES - guesses.length} ${TRIES - guesses.length === 1 ? "try" : "tries"} left`}</p></div>
          {!over && <Chooser pool={pool} fit={fit} used={guesses.map((g) => g.s)} busy={busy || !clues} onPick={(s) => void take(s)} />}
          {note && <p role="alert" className="mt-2 text-sm text-danger">{note}</p>}
          {guesses.length > 0 && (
            <ol className="mt-3 divide-y divide-hairline">
              {guesses.map((g, i) => g.s && <GuessRow key={i} g={g} />)}
              {skips > 0 && <li className="py-3 text-sm t-muted">{skips === 1 ? "1 try" : `${skips} tries`} used for clues</li>}
            </ol>
          )}
          {!over && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="t-mid">{guesses.some((g) => g.s) && fit.length ? `${fit.length} of ${pool.length} companies still fit.` : "It is one of the hundred largest companies."}</p>
              {guesses.length < TRIES - 1 && <button type="button" disabled={busy || !clues} onClick={() => void take(null)} className="btn-ghost !min-h-11">Use a try to see the next clue</button>}
            </div>
          )}
          {over && (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                <Share text={shareText(numberOf(day), guesses, `${typeof window === "undefined" ? "" : window.location.origin}/play`)} />
                {answer && <Link href={`/watch?s=${encodeURIComponent(answer.s)}`} className="btn-ghost !min-h-11">Watch its story<ArrowRight className="h-4 w-4" /></Link>}
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-hairline pt-4 text-center">
                {([["Played", done.length], ["Solved", solved.length], ["Days in a row", run]] as const).map(([l, v]) => <p key={l}><span className="num-in block text-2xl font-semibold tabular-nums">{v}</span><span className="text-xs t-muted">{l}</span></p>)}
              </div>
              {solved.length > 1 && <div className="mt-4"><p className="mb-2 text-sm font-medium">Tries you needed</p><CountBars rows={Array.from({ length: TRIES }, (_, i) => ({ label: String(i + 1), count: solved.filter((p) => p.g.length === i + 1).length }))} /></div>}
            </>
          )}
        </section>
      </div>
      {earlier.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-sm t-mid">Play another day</span>
          {earlier.map((d, i) => { const p = played[d], ended = p && isOver(p.g); return <button key={d} type="button" className="pill" aria-pressed={d === day} onClick={() => setDay(d)}>{ended && (p.g.some((g) => g.right) ? <Check aria-label="Solved" className="h-3.5 w-3.5" /> : <X aria-label="Not solved" className="h-3.5 w-3.5" />)}{i === 0 ? "Today" : dayName(d)}</button>; })}
        </div>
      )}
    </>
  );
}

function GuessRow({ g }: { g: Guess }) {
  return (
    <li className="arrive flex items-center gap-3 py-2.5">
      <StockLogo symbol={g.s} size="sm" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium">{g.n}</p>
        {g.right ? <p className="mt-1 text-sm font-medium text-accent">That is the one</p> : (
          <p className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
            <Hint good={g.sameSector}>{g.sameSector ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}{g.sameSector ? "Same sector" : "Other sector"}</Hint>
            <Hint good={g.size === "close"}>{g.size === "close" ? <Equal className="h-3 w-3" /> : g.size === "bigger" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{g.size === "close" ? "About this size" : `It is ${g.size}`}</Hint>
            <Hint good={g.year === "close"}>{g.year === "close" ? <Equal className="h-3 w-3" /> : g.year === "better" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{g.year === "close" ? "A similar year" : `Its year was ${g.year}`}</Hint>
          </p>
        )}
      </div>
    </li>
  );
}
const Hint = ({ good, children }: { good: boolean; children: React.ReactNode }) => <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1", good ? "bg-mark/25 font-medium" : "bg-bg-2 t-mid")}>{children}</span>;

/** Type a name, or open the whole list. Those the guesses rule out are faint, so the list helps to think. */
function Chooser({ pool, fit, used, busy, onPick }: { pool: Known[]; fit: Known[]; used: string[]; busy: boolean; onPick: (s: string) => void }) {
  const [q, setQ] = useState(""), [all, setAll] = useState(false), want = q.trim().toLowerCase(), fits = useMemo(() => new Set(fit.map((f) => f.s)), [fit]);
  const left = pool.filter((p) => !used.includes(p.s)), hits = want ? left.filter((p) => p.n.toLowerCase().split(/\s+/).some((w) => w.startsWith(want)) || p.n.toLowerCase().includes(want) || p.s.toLowerCase().startsWith(want)) : all ? [...left].sort((a, b) => Number(fits.has(b.s)) - Number(fits.has(a.s)) || a.n.localeCompare(b.n)) : [];
  const go = (s: string) => { setQ(""); setAll(false); onPick(s); };
  return (
    <div className="mt-3">
      <div className="flex min-h-12 items-center gap-3 rounded-lg border border-border-strong pl-4 focus-within:border-fg">
        <Search aria-hidden className="h-4 w-4 shrink-0 t-muted" />
        <input value={q} disabled={busy} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && hits.length && want) go(hits[0].s); }} placeholder="Which company is it?" aria-label="Your guess" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-12 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
        <button type="button" disabled={busy} aria-expanded={all} onClick={() => setAll(!all)} className="h-12 shrink-0 px-3 text-sm font-medium underline underline-offset-4">{all ? "Close" : "List"}</button>
      </div>
      {hits.length > 0 && (
        <ul className="mt-2 max-h-60 divide-y divide-hairline overflow-y-auto overscroll-contain rounded-lg border border-hairline">
          {hits.slice(0, want ? 8 : 100).map((p) => (
            <li key={p.s}><button type="button" disabled={busy} onClick={() => go(p.s)} className={cn("flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left hover:bg-bg-2", !fits.has(p.s) && "opacity-45")}><StockLogo symbol={p.s} size="sm" /><span className="min-w-0 flex-1 truncate text-sm font-medium">{p.n}</span><span className="max-w-[40%] shrink-0 truncate text-xs t-muted">{p.sec}</span></button></li>
          ))}
        </ul>
      )}
      {want && !hits.length && <p className="mt-2 text-sm t-muted">None of the hundred has that name.</p>}
    </div>
  );
}

function Share({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn-brand !min-h-11" onClick={async () => {
      if (navigator.share) { await navigator.share({ text }).catch(() => {}); return; }
      try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { window.prompt("Copy this", text); }
    }}>{copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}{copied ? "Copied" : "Challenge a friend"}</button>
  );
}
