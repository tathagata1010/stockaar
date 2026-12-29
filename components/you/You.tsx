"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { still } from "@/components/anim/canvas";
import { DotStage, Words } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { Blind } from "@/components/you/Blind";
import { Habits } from "@/components/you/Habits";
import { Ideas } from "@/components/you/Ideas";
import { Like } from "@/components/you/Like";
import { Look } from "@/components/you/Look";
import { SinceYouLooked } from "@/components/you/Since";
import { forgetLearnt } from "@/components/learner/store";
import { change, forgetYou } from "@/components/you/store";
import { useTaste, type Taste } from "@/components/you/useTaste";
import { asSeeds } from "@/lib/dots";
import { closeAt, matchesOf, NEEDED, screenOf, tasteWords, type Facts, type Match } from "@/lib/taste";
import { forgetUsage } from "@/lib/usage";
import { knownTo, type You as Person } from "@/lib/you";
import { cn } from "@/lib/utils";

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const stockHref = (s: string) => `/stock/${encodeURIComponent(s)}`;

/** The page a person's own use builds. Until four companies are known it asks for them, and it opens when they say so. */
export function You() {
  const me = useTaste(true), [open, setOpen] = useState<boolean | null>(null), ready = !!me && me.count >= NEEDED;
  useEffect(() => { if (me && open === null) setOpen(ready); }, [me, open, ready]);
  if (!me || open === null || me.f === undefined) return <div className="h-[560px] rounded-lg shimmer" />;
  if (!me.f) return <div className="card p-6 text-sm"><p>Company figures did not load, so there is nothing to compare with. What you opened is still kept on this device.</p><button type="button" onClick={me.again} className="btn-brand mt-4 !min-h-11">Try again</button></div>;
  return open && ready ? <Known me={me} f={me.f} /> : <Start me={me} f={me.f} ready={ready} onOpen={() => { setOpen(true); window.scrollTo({ top: 0 }); }} />;
}

const WELL_KNOWN = ["TITAN", "INFY", "HDFCBANK", "MARUTI", "SUNPHARMA", "ITC", "HAL", "RELIANCE", "TATAPOWER", "DMART", "IRFC", "ETERNAL", "ASIANPAINT", "DLF", "POLYCAB", "COALINDIA"];

function Start({ me, f, ready, onOpen }: { me: Taste; f: Facts; ready: boolean; onOpen: () => void }) {
  useEffect(() => { if (window.location.hash === "#blind") document.getElementById("blind")?.scrollIntoView({ block: "start" }); }, []);
  const mine = useMemo(() => new Set([...Object.keys(me.you.c), ...me.you.pick, ...me.held, ...me.you.blind.map((b) => b.won)]), [me.you, me.held]);
  const faces = WELL_KNOWN.filter((s) => f.s.includes(s)).slice(0, 12);
  return (
    <>
      <section className="card grid items-center gap-5 p-4 sm:p-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-10">
        <DotStage scene={`start-${mine.size}`} place={(w, h) => asSeeds(f.s.map((s) => (mine.has(s) ? 0 : 2)), w, h, ["mark", "d1", "soft"])} className="h-[168px] sm:h-[280px]" />
        <div className="relative min-w-0">
          <h2 className="t-h2">{ready ? "That is enough to go on" : "This page builds itself from what you open"}</h2>
          <p className="mt-2 max-w-xl leading-relaxed t-mid">{ready ? "It has compared yours with every other company. See what they have in common." : `Each dot is a company. After ${NEEDED} of them it works out what you look for, and finds others like them.`}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
            <span role="img" aria-label={`${Math.min(me.count, NEEDED)} of ${NEEDED} companies`} className="flex gap-2">{Array.from({ length: NEEDED }, (_, i) => <span key={i} className={cn("h-3.5 w-3.5 rounded-full border-2 transition-colors duration-300", i < me.count ? "border-mark bg-mark" : "border-border-strong")} />)}</span>
            {ready ? <span className="relative inline-block"><button type="button" onClick={onOpen} className="btn-brand !min-h-11">Show me<ArrowRight className="h-4 w-4" /></button><Burst n={18} far={60} /></span> : <span className="text-sm t-muted">{NEEDED - me.count} more to go. Two quick ways below.</span>}
          </div>
        </div>
      </section>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <Panel id="blind" title="Pick blind" lead="Two companies, no names. Which would you rather read about?"><Blind me={me} f={f} /></Panel>
        <Panel title="Or tap the ones that interest you" lead="Tap again to take one back.">
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {faces.map((s) => {
              const on = me.you.pick.includes(s);
              return (
                <li key={s}>
                  <button type="button" aria-pressed={on} onClick={() => change((y) => ({ ...y, pick: on ? y.pick.filter((x) => x !== s) : [...y.pick, s] }))} className={cn("card-link flex h-full min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 px-1 py-3 text-center text-xs font-medium leading-tight", on ? "border-mark" : "border-border")}>
                    <StockLogo symbol={s} size="md" /><span className="line-clamp-2">{f.n[f.s.indexOf(s)]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </>
  );
}

const STEPS = ["Everyone", "Yours", "Like yours"] as const;

function Known({ me, f }: { me: Taste; f: Facts }) {
  const { you, taste, leans } = me, known = useMemo(() => knownTo(you, me.held), [you, me.held]);
  const matches = useMemo(() => matchesOf(f, leans, taste, known), [f, leans, taste, known]);
  const need = taste.length ? closeAt(matches, taste.length) : 0, near = useMemo(() => (need ? matches.filter((m) => m.n >= need) : matches.slice(0, 12)), [matches, need]);
  return (
    <>
      <Hero me={me} f={f} near={near} need={need} />
      <div className="mt-6">
        <Tabbed label="Made for you" items={[
          { id: "like", label: "Like yours", count: near.length, content: <Like me={me} f={f} list={near} all={matches} need={need} /> },
          { id: "blind", label: "Pick blind", content: <Panel title="Pick blind" lead="Two companies, no names. Which would you rather read about? Five a day, and each one teaches this page."><div className="mx-auto max-w-xl"><Blind me={me} f={f} /></div></Panel> },
          { id: "habits", label: "Your round", content: <Habits you={you} /> },
          { id: "look", label: "What you look for", content: <Look me={me} f={f} /> },
          { id: "since", label: "Since you looked", content: <SinceYouLooked you={you} f={f} /> },
        ]} />
      </div>
      <Ideas f={f} you={you} taste={taste} className="mt-8" />
      <p className="mt-6 text-xs leading-relaxed t-muted">
        All of this is worked out on this device, from what you opened here. None of it is sent to us. <button type="button" className="underline underline-offset-2 hover:text-fg" onClick={() => { if (window.confirm("Clear what this page has learnt, and the tools you used? Your portfolio and watchlist stay.")) { forgetYou(); forgetUsage(); forgetLearnt(); } }}>Clear it and start again</button>
      </p>
    </>
  );
}

function sourceWords(you: Person, held: string[], count: number): string {
  // Each company is counted once, under the first way it came in.
  const seen = new Set(you.no), of = (list: string[], how: string) => { const n = list.filter((s) => !seen.has(s) && seen.add(s)).length; return n ? [`${n} ${how}`] : []; };
  const parts = [...of(Object.keys(you.c), "opened"), ...of(held, "held"), ...of(you.pick, "chosen"), ...of(you.blind.map((b) => b.won), "picked blind")];
  return `From ${many(count, "company", "companies")}: ${parts.join(", ")}.`;
}

/** Every company as a dot. Theirs come to the middle, and the ones like them gather round. */
function Hero({ me, f, near, need }: { me: Taste; f: Facts; near: Match[]; need: number }) {
  const { you, taste, held } = me, [step, setStep] = useState(0), [at, setAt] = useState<number | null>(null), played = useRef(false);
  const mine = useMemo(() => new Set([...Object.keys(you.c), ...you.pick, ...held, ...you.blind.map((b) => b.won)].filter((s) => !you.no.includes(s))), [you, held]), close = useMemo(() => new Set(near.map((m) => m.i)), [near]);
  // It plays through once, then stays where it is put.
  useEffect(() => {
    if (played.current) return;
    if (still()) { played.current = true; setStep(2); return; }
    const t = [setTimeout(() => setStep(1), 1100), setTimeout(() => { setStep(2); played.current = true; }, 2900)];
    return () => t.forEach(clearTimeout);
  }, []);
  const choose = (n: number) => { played.current = true; setStep(n); setAt(null); };
  const kind = (i: number) => (step > 0 && mine.has(f.s[i]) ? 0 : step > 1 && close.has(i) ? 1 : 2);
  const link = screenOf(f, taste), pick = at === null ? null : { s: f.s[at], n: f.n[at], own: mine.has(f.s[at]), fits: near.find((m) => m.i === at)?.n };
  const words = tasteWords(taste);
  return (
    <section className="card grid gap-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10">
      <div className="min-w-0">
        <DotStage
          scene={`${step}-${mine.size}-${near.length}-${taste.map((t) => t.id)}`} place={(w, h) => asSeeds(f.s.map((_, i) => kind(i)), w, h, ["mark", "d1", "soft"])}
          onPick={(i, _, tapped) => { if (i !== null || tapped) setAt(i); }} className="h-[270px] sm:h-[330px]"
        />
        <div className="mt-2 flex min-h-11 items-center justify-center text-sm">
          {pick ? (
            <Link href={stockHref(pick.s)} className="group flex min-h-11 max-w-full items-center gap-2.5 rounded-full border border-border px-3">
              <StockLogo symbol={pick.s} size="xs" /><span className="truncate font-medium">{pick.n}</span>
              <span className="shrink-0 t-muted">{pick.own ? "one of yours" : pick.fits && need ? `fits ${pick.fits} of ${taste.length}` : ""}</span><ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : <span className="t-muted">Each dot is a company. Tap one.</span>}
        </div>
      </div>
      <div className="flex min-w-0 flex-col justify-center">
        <div className="seg self-start" role="group" aria-label="Show">{STEPS.map((x, n) => <button key={x} type="button" aria-pressed={step === n} onClick={() => choose(n)}>{n > 0 && <span aria-hidden className={cn("mr-1.5 inline-block h-2 w-2 rounded-full", n === 1 ? "bg-mark" : "bg-d1")} />}{x}</button>)}</div>
        <h2 className="mt-4 text-2xl font-semibold leading-snug tracking-tight sm:text-[1.75rem]">
          {words ? <Words text={`You lean towards companies that ${words}.`} /> : "Your companies have little in common, so far."}
        </h2>
        <p className="mt-3 leading-relaxed t-mid">
          {taste.length ? <>{many(near.length, "other company", "other companies")} {need === taste.length ? (need === 1 ? (near.length === 1 ? "does the same" : "do the same") : `${near.length === 1 ? "has" : "have"} ${need === 2 ? "both" : `all ${need}`}`) : `${near.length === 1 ? "has" : "have"} at least ${need} of these ${taste.length}`}.{near.length > 60 && " Open a few more and it narrows down."} </> : "No pattern stands out yet. Below are the closest to yours on everything we measure. "}
          <span className="t-muted">{sourceWords(you, held, me.count)}</span>
        </p>
        <div className="mt-5 flex flex-wrap gap-2 max-sm:[&>*]:flex-1">
          {taste.length > 0 && link.count > 0 && <Link href={link.href} className="btn-brand !min-h-11"><span>See {link.count === 1 ? "the one" : `all ${link.count}`}<span className="max-sm:sr-only"> in the screener</span></span><ArrowRight className="h-4 w-4" /></Link>}
          <a href="#look" className="btn-ghost !min-h-11">Correct it</a>
        </div>
      </div>
    </section>
  );
}
