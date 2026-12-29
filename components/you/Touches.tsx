"use client";

// What "Made for you" adds to other pages. Each of these shows nothing until enough is known.
import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight, Check, ChevronDown, Minus } from "lucide-react";
import { DotStage } from "@/components/anim/DotStage";
import { MyTool } from "@/components/desk/Welcome";
import { Faces } from "@/components/ui/Visuals";
import { Fits } from "@/components/you/Like";
import { useTaste } from "@/components/you/useTaste";
import { asSeeds } from "@/lib/dots";
import { fitsWell, has, matchesOf, NEEDED, placeOf, tasteWords } from "@/lib/taste";
import { knownTo } from "@/lib/you";
import { cn } from "@/lib/utils";

/** On a company's page: how much of what they look for it has. */
export function FitsYou({ symbol }: { symbol: string }) {
  const me = useTaste(), i = me?.f ? placeOf(me.f, symbol) : -1;
  if (!me?.f || i < 0 || me.taste.length < 2) return null;
  const f = me.f, fits = me.taste.map((t) => has(f, i, t.id)), n = fits.filter(Boolean).length;
  return (
    <details className="sheet-in group mt-3 max-w-md rounded-lg border border-border text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-3.5 py-2">
        <Fits taste={me.taste} fits={fits} /><span className="min-w-0 flex-1 leading-snug">{me.taste.length === 2 && n !== 1 ? `Has ${n ? "both" : "neither"} of the things you look for` : `Has ${n === 0 ? "none" : n === me.taste.length ? "all" : n} of the ${me.taste.length} things you look for`}</span>
        <ChevronDown aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-open:rotate-180" />
      </summary>
      <ul className="space-y-1.5 border-t border-hairline px-3.5 pb-1 pt-3">
        {me.taste.map((t, k) => <li key={t.id} className="flex items-start gap-2.5">{fits[k] ? <Check aria-label="Yes" className="mt-0.5 h-4 w-4 shrink-0 text-mark" strokeWidth={2.5} /> : <Minus aria-label="No" className="mt-0.5 h-4 w-4 shrink-0 t-muted" />}<span className={cn(!fits[k] && "t-muted")}>{t.one}<span className="block text-xs t-muted">{t.rule}</span></span></li>)}
      </ul>
      <Link href="/you" className="group/l flex min-h-11 items-center gap-1.5 px-3.5 font-medium">See others like yours<ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover/l:translate-x-0.5" /></Link>
    </details>
  );
}

/** In a list: which of these companies have nearly everything they look for. */
export function useFitting(symbols: string[]): Set<string> {
  const me = useTaste(), f = me?.f, taste = me?.taste;
  return useMemo(() => new Set(f && taste && taste.length > 1 ? symbols.filter((s) => { const i = placeOf(f, s); return i >= 0 && fitsWell(taste.filter((t) => has(f, i, t.id)).length, taste.length); }) : []), [f, taste, symbols]);
}

/** On the home page: three companies like theirs. Until those are known, the tool they use most. */
export function ForYou({ className }: { className?: string }) {
  const me = useTaste(), f = me?.f, list = useMemo(() => (me && f ? matchesOf(f, me.leans, me.taste, knownTo(me.you, me.held)).slice(0, 3) : []), [me, f]);
  if (me && (me.count < NEEDED || f === null)) return <MyTool className={cn("max-sm:hidden", className)} />;
  if (!me || !f || !list.length) return <div className={cn("for-known h-[122px] max-w-xl rounded-lg shimmer", className)} />;
  const mine = Math.min(40, Math.max(6, Math.round(me.count * 1.4)));
  return (
    <Link href="/you" className={cn("for-known card sheet-in group flex max-w-xl items-center gap-4 p-4", className)}>
      <DotStage scene="home" place={(w, h) => asSeeds(Array.from({ length: 170 }, (_, i) => (i < mine ? 0 : i < mine + 34 ? 1 : 2)), w, h, ["mark", "d1", "soft"])} className="h-[88px] w-[88px] shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2"><span className="text-sm t-muted">Like the ones you open</span><Faces symbols={list.map((m) => f.s[m.i])} className="shrink-0" /></span>
        <span className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug">{list.map((m) => f.n[m.i]).join(", ")}</span>
        <span className="mt-0.5 line-clamp-2 text-sm leading-snug t-mid">{me.taste.length ? `They ${tasteWords(me.taste.filter((t) => list.every((m) => has(f, m.i, t.id))).slice(0, 2)) || "share most of what yours do"}.` : "The closest we found so far."}</span>
      </span>
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
