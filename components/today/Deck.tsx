"use client";

// Today's cards. Most ask for a guess, and the dots fly to the answer. What someone answers, opens,
// skips or asks for more of decides the very next card, worked out on this device (lib/deck.ts).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ThumbsDown, ThumbsUp } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { still } from "@/components/anim/canvas";
import { DotStage, Tags } from "@/components/anim/DotStage";
import { LOOKS } from "@/components/desk/looks";
import { useSaved } from "@/components/holdings/store";
import { learn, loadPool, readLearnt, useLearnt } from "@/components/learner/store";
import { StockLogo } from "@/components/StockLogo";
import { Mix } from "@/components/today/Mix";
import { answered, countAt, waiting } from "@/components/today/pictures";
import { useDrag } from "@/components/today/useDrag";
import { symbolsIn } from "@/components/you/useTaste";
import { useYou } from "@/components/you/store";
import { HAND, judged, nextCard, type Card, type Dealt, type Lean } from "@/lib/deck";
import { asGroups } from "@/lib/dots";
import { FEATURES } from "@/lib/journeys";
import { COUNTS, dayOf, note, type Learnt } from "@/lib/learner";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { likedOf } from "@/lib/you";
import { cn } from "@/lib/utils";

const MORE = 5;
const buzz = (ms: number | number[]) => { if (!still()) navigator.vibrate?.(ms); };
const today = () => dayOf(Date.now());
const doneToday = (l: Learnt) => (l.day?.d === today() ? l.day.done : 0);

export function Deck({ className }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null), refocus = useRef(false), heading = useRef<HTMLHeadingElement>(null), learnt = useLearnt(), you = useYou(), saved = useSaved();
  const [near, setNear] = useState(false), [seen, setSeen] = useState(false), [pool, setPool] = useState<Card[] | null | undefined>();
  const [now, setNow] = useState<Dealt | null | undefined>(), [limit, setLimit] = useState(HAND), [guess, setGuess] = useState<number | null>(null), [open, setOpen] = useState(false), [leaving, setLeaving] = useState<-1 | 1 | null>(null), [told, setTold] = useState<string | null>(null);

  useEffect(() => {
    const obs = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { setNear(true); if (e.intersectionRatio > 0.25) { setSeen(true); obs.disconnect(); } } }, { rootMargin: "0px", threshold: [0, 0.3] });
    if (box.current) obs.observe(box.current);
    return () => obs.disconnect();
  }, []);
  useEffect(() => { if (near && pool === undefined) void loadPool().then(setPool); }, [near, pool]);

  const lean = useMemo((): Lean => {
    const liked = you ? likedOf(you, symbolsIn(saved), Date.now()) : [], sec = new Map<string, number>();
    for (const { s, w } of liked) { const x = SYMBOL_META_BY_SYMBOL[s]?.sector; if (x) sec.set(x, (sec.get(x) ?? 0) + w); }
    return { s: new Map(liked.map(({ s, w }) => [s, w])), sec, name: (s) => SYMBOL_META_BY_SYMBOL[s]?.name ?? s };
  }, [you, saved]);
  const deal = useCallback((l: Learnt): Dealt | null => { const n = doneToday(l); return pool ? nextCard(pool, l, lean, n ? l.met.slice(-n) : [], Date.now()) : null; }, [pool, lean]);
  // The first card, once both the pool and this device have answered.
  useEffect(() => {
    if (!pool || !you || now !== undefined) return;
    const l = readLearnt();
    if (doneToday(l) > HAND) setLimit(doneToday(l));
    setNow(deal(l));
  }, [pool, you, now, deal]);

  const done = learnt ? doneToday(learnt) : 0, over = !!pool && now !== undefined && (done >= limit || now === null), card = now?.card;

  useEffect(() => { if (refocus.current) { refocus.current = false; heading.current?.focus({ preventScroll: true }); } }, [now]);

  const answer = (g: number) => {
    if (!card || open) return;
    const j = judged(card.play, g);
    setGuess(g); setOpen(true);
    buzz(j?.right ? [12, 50, 12] : 10);
    learn((l) => { const n = note(l, card.to, COUNTS.answered, Date.now()), d = n.day?.d === today() ? n.day : { d: today(), done: 0, right: 0, of: 0 }; return { ...n, day: { ...d, right: d.right + Number(j!.right), of: d.of + 1 }, eye: { right: n.eye.right + Number(j!.right), of: n.eye.of + 1 } }; });
  };
  const leave = (how: "next" | "more" | "fewer") => {
    if (!card || leaving) return;
    const plain = how === "next", skipped = plain && !open && card.play.kind !== "read";
    const l = learn((x) => {
      const n = note(x, card.to, how === "more" ? COUNTS.more : how === "fewer" ? COUNTS.fewer : skipped ? COUNTS.skipped : 0, Date.now()), d = n.day?.d === today() ? n.day : { d: today(), done: 0, right: 0, of: 0 };
      return { ...n, met: [...n.met.filter((id) => id !== card.id), card.id].slice(-160), day: { ...d, done: d.done + 1 } };
    });
    if (l.on) setTold(how === "more" ? `More on ${LOOKS[card.to].name.toLowerCase()} from now on` : how === "fewer" ? `Less on ${LOOKS[card.to].name.toLowerCase()} from now on` : null); else setTold(null);
    if (!plain) buzz(8);
    setLeaving(how === "more" ? 1 : -1);
    // Someone on a keyboard or a screen reader is taken to the next card, not back to the top of the page.
    refocus.current = !!box.current?.contains(document.activeElement);
    setTimeout(() => { setNow(deal(l)); setGuess(null); setOpen(false); setLeaving(null); }, still() ? 0 : 230);
  };
  const drag = useDrag((way) => leave(way > 0 ? "more" : "next"), !leaving);

  return (
    <div ref={box} className={cn("relative", className)}>
      <Progress done={Math.min(done, limit)} of={limit} />
      <div className="relative mt-3">
        <span aria-hidden className="absolute inset-x-5 -bottom-3 top-8 rounded-2xl border border-border bg-card/70" />
        <span aria-hidden className="absolute inset-x-2.5 -bottom-1.5 top-6 rounded-2xl border border-border bg-card" />
        {pool === null ? <Frame><p className="m-auto max-w-60 text-center text-sm t-mid">Today&apos;s cards did not load. <button type="button" className="font-medium text-fg underline underline-offset-4" onClick={() => { setPool(undefined); }}>Try again</button></p></Frame>
          : over && learnt ? <End heading={heading} learnt={learnt} seen={seen} more={now !== null} onMore={() => setLimit(done + MORE)} />
          : !card ? <div className="relative h-[484px] rounded-2xl border border-border shimmer" />
          : (
            <article key={card.id} {...drag} aria-label={LOOKS[card.to].name} className={cn("deal-in relative flex h-[484px] touch-pan-y select-none flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:cursor-grab sm:p-5", leaving && (leaving > 0 ? "gone-right" : "gone-left"))} style={{ ["--tint" as string]: `var(${LOOKS[card.to].tint})` }}>
              <Face card={card} why={now!.why} heading={heading} />
              <Play key={card.id} card={card} guess={guess} open={open} wait={!seen} setGuess={setGuess} answer={answer} />
              <div className="mt-auto flex items-center gap-2 pt-3">
                <button type="button" onClick={() => leave("fewer")} title="Fewer like this" aria-label="Fewer like this" className="btn-ghost !h-11 !w-12 !px-0"><ThumbsDown className="h-[18px] w-[18px]" /></button>
                <button type="button" onClick={() => leave("next")} className={cn("!min-h-11 min-w-0 flex-1", open || card.play.kind === "read" ? "btn-brand" : "btn-ghost")}>{open || card.play.kind === "read" ? "Next" : "Skip"}<ArrowRight className="h-4 w-4" /></button>
                <button type="button" onClick={() => leave("more")} title="More like this" aria-label="More like this" className="btn-ghost !h-11 !w-12 !px-0"><ThumbsUp className="h-[18px] w-[18px]" /></button>
              </div>
              <span aria-hidden className="pull-more absolute left-4 top-4 rounded-md border-2 border-mark bg-card px-2.5 py-1 text-sm font-semibold text-mark">More like this</span>
              <span aria-hidden className="pull-next absolute right-4 top-4 rounded-md border-2 border-border-strong bg-card px-2.5 py-1 text-sm font-semibold t-mid">{open || card.play.kind === "read" ? "Next" : "Skip"}</span>
            </article>
          )}
      </div>
      <p aria-live="polite" className="mt-6 min-h-5 text-center text-xs t-muted">{over ? "" : told ? <span key={told} className="arrive inline-flex items-center gap-1.5"><Check aria-hidden className="h-3.5 w-3.5 text-mark" strokeWidth={3} />{told}</span> : card?.play.kind === "share" && !open && guess === null ? "Drag across the dots to make your guess" : <span className="sm:hidden">Swipe right for more like it, left to move on</span>}</p>
    </div>
  );
}

const Frame = ({ children }: { children: React.ReactNode }) => <div className="relative flex h-[484px] flex-col rounded-2xl border border-border bg-card p-4 sm:p-5">{children}</div>;

/** A dot for each card of the day. */
function Progress({ done, of }: { done: number; of: number }) {
  return (
    <div className="flex h-5 items-center justify-between gap-3">
      <span role="img" aria-label={`${done} of ${of} cards`} className="flex flex-wrap items-center gap-1.5">{Array.from({ length: of }, (_, i) => <span key={i} className={cn("rounded-full transition-all duration-300", i < done ? "h-2.5 w-2.5 bg-mark" : i === done ? "h-2.5 w-2.5 border-2 border-mark" : "h-2 w-2 bg-border")} />)}</span>
      <span className="text-xs tabular-nums t-muted">{Math.min(done + 1, of)} of {of}</span>
    </div>
  );
}

function Face({ card, why, heading }: { card: Card; why: string | null; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const look = LOOKS[card.to];
  return (
    <>
      <p className="flex min-h-10 items-center gap-3 text-sm"><span aria-hidden className="icon-tile !h-9 !w-9"><look.icon className="h-[18px] w-[18px]" /></span><span className="min-w-0"><span className="block font-semibold leading-tight">{look.name}</span>{why && <span className="block truncate text-xs t-muted">{why}</span>}</span></p>
      <h3 ref={heading} tabIndex={-1} className="mt-3 text-[1.0625rem] font-semibold leading-snug tracking-tight outline-none sm:text-lg">{card.ask}</h3>
    </>
  );
}

function Play({ card, guess, open, wait, setGuess, answer }: { card: Card; guess: number | null; open: boolean; wait: boolean; setGuess: (g: number) => void; answer: (g: number) => void }) {
  const { play } = card, read = play.kind === "read", shown = open || read, sliding = play.kind === "share" && !open, g = guess ?? (play.kind === "share" ? Math.round(play.of / 2) : 0);
  const stage = useRef<HTMLDivElement>(null), held = useRef(false), [calm, setCalm] = useState(true);
  // The waiting dots hover for a few seconds, then settle.
  useEffect(() => { const t = setTimeout(() => setCalm(false), 5000); return () => clearTimeout(t); }, []);
  const at = (e: React.PointerEvent) => { const b = stage.current!.getBoundingClientRect(); if (play.kind === "share") setGuess(countAt(play.of, e.clientX - b.left, b.width, b.height)); };
  const verdict = open && guess !== null ? judged(play, guess) : null;
  return (
    <>
      <div
        ref={stage} data-noswipe={sliding || undefined} className={cn("relative mt-1 min-h-0 flex-1", sliding && "cursor-ew-resize touch-pan-y")}
        {...(sliding && { onPointerDown: (e: React.PointerEvent) => { held.current = true; e.currentTarget.setPointerCapture(e.pointerId); at(e); }, onPointerMove: (e: React.PointerEvent) => { if (held.current) at(e); }, onPointerUp: () => { held.current = false; }, onPointerCancel: () => { held.current = false; } })}
      >
        <DotStage scene={shown ? "answer" : `wait-${g}`} place={(w, h) => (shown ? answered(play, w, h).looks : waiting(play, g, w, h))} pace={sliding && guess !== null ? "snap" : "swarm"} alive={!shown && calm && guess === null} wait={wait} className="h-full w-full">
          {({ w, h }) => (shown ? <Tags id="answer" tags={answered(play, w, h).tags} /> : null)}
        </DotStage>
        {read && !play.bars && <span aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">{play.face ? <StockLogo symbol={play.face} size="lg" /> : <span className="text-4xl font-semibold t-mid">?</span>}</span>}
      </div>
      <div className="min-h-[104px]">
        {sliding && (
          <div className="pt-1">
            <div className="flex items-center gap-4">
              <output className="w-[4.5rem] shrink-0 text-3xl font-semibold tabular-nums tracking-tight">{g}</output>
              <input type="range" min={0} max={play.of} value={g} aria-label={`Your guess, out of ${play.of}`} aria-valuetext={`${g} of ${play.of}`} onChange={(e) => setGuess(Number(e.target.value))} className="slider block !h-10 w-full" style={{ ["--at" as string]: `${(g / play.of) * 100}%` }} />
            </div>
            <button type="button" onClick={() => answer(g)} className="btn-brand mt-1.5 !min-h-11 w-full">I say {g}. Show me</button>
          </div>
        )}
        {play.kind === "pick" && !open && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {play.options.map((o, i) => <button key={o} type="button" onClick={() => answer(i)} className="btn-ghost !min-h-[4.5rem] flex-col !gap-1.5 !px-2 text-center !font-semibold leading-tight">{play.faces && <StockLogo symbol={play.faces[i]} size="xs" />}<span className="line-clamp-2">{o}</span></button>)}
          </div>
        )}
        {shown && (
          <div aria-live="polite" className="arrive" style={{ animationDelay: read ? "250ms" : "550ms" }}>
            {verdict && <p className="flex items-center gap-2 text-[15px] font-semibold"><span className="relative">{verdict.right && <Burst n={18} far={70} late={600} />}<span className={cn("flex h-5 w-5 items-center justify-center rounded-full", verdict.right ? "bg-mark text-white" : "border-2 border-border-strong")}>{verdict.right && <Check aria-hidden className="h-3 w-3" strokeWidth={4} />}</span></span>{verdict.says}{play.kind === "share" && <span className="font-normal t-muted">You said {guess}, it is {play.truth}</span>}</p>}
            <p className={cn("leading-snug", verdict ? "mt-1.5 text-sm t-mid" : "line-clamp-3 text-[15px]")}>{card.says}</p>
            <Link href={card.href} draggable={false} onClick={() => learn((l) => note(l, card.to, COUNTS.openedCard, Date.now()))} className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-medium">{card.open}<ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>
          </div>
        )}
      </div>
    </>
  );
}

/** The day is done: how the guesses went, and what the next cards lean to. */
function End({ heading, learnt, seen, more, onMore }: { heading: React.RefObject<HTMLHeadingElement | null>; learnt: Learnt; seen: boolean; more: boolean; onMore: () => void }) {
  const d = learnt.day, of = d?.of ?? 0, right = d?.right ?? 0, tool = (Object.entries(learnt.arms) as [keyof typeof LOOKS, { y: number; n: number }][]).filter(([id, a]) => a.y > a.n && FEATURES.some((f) => f.id === id) && !["stock", "you", "today"].includes(id)).sort((a, b) => b[1].y - a[1].y)[0]?.[0];
  const place = (w: number, h: number) => asGroups([{ n: right, big: String(right), small: "Close or right", ink: "mark" }, { n: of - right, big: String(of - right), small: "Off the mark", ink: "soft" }], w, h);
  return (
    <Frame>
      <h3 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">That is today&apos;s set</h3>
      <p className="mt-1 text-sm t-mid">{of > 0 ? `You came close on ${right} of ${of} ${of === 1 ? "guess" : "guesses"}${learnt.eye.of > of ? `, and on ${learnt.eye.right} of ${learnt.eye.of} so far` : ""}.` : "New ones tomorrow."} {of > 0 && "New ones tomorrow."}</p>
      {of > 1 && right > 0 && right < of ? <DotStage scene={`end-${right}-${of}`} place={(w, h) => place(w, h).looks} wait={!seen} className="mt-1 h-[132px]">{({ w, h }) => <Tags id="end" tags={place(w, h).tags} />}</DotStage> : <div className="h-3" />}
      <div className="mt-2 min-h-0 flex-1 overflow-hidden"><Mix rows={3} title={learnt.on ? "What the next ones lean to" : undefined} /></div>
      <div className="mt-auto flex gap-2 pt-3">
        {more && <button type="button" onClick={onMore} className="btn-ghost !min-h-11 flex-1">{MORE} more</button>}
        {tool ? <Link href={FEATURES.find((f) => f.id === tool)!.href} className="btn-brand !min-h-11 min-w-0 flex-[1.6]"><span className="truncate">Open {LOOKS[tool].name.toLowerCase()}</span><ArrowRight className="h-4 w-4 shrink-0" /></Link> : <Link href="/today#learnt" className="btn-brand !min-h-11 flex-[1.6]">What it has learnt</Link>}
      </div>
    </Frame>
  );
}
