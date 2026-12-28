"use client";

import Link from "next/link";
import { useState } from "react";
import { X } from "lucide-react";
import { LiveDelta } from "@/components/anim/Live";
import { StockLogo } from "@/components/StockLogo";
import { change } from "@/components/you/store";
import type { Taste } from "@/components/you/useTaste";
import { useGlide } from "@/lib/hooks/useGlide";
import { outsideOf, type Facts, type Lean, type Match } from "@/lib/taste";
import { toast } from "@/lib/toast";
import { dayOf } from "@/lib/you";
import { figuresFor, whole, type Figure } from "@/lib/you-made";
import { cn } from "@/lib/utils";

const FIRST = 8;
/** The colour follows the figure as shown, so "0%" has none. */
const toneOf = (v: number) => (Math.round(v) > 0 ? "text-accent" : Math.round(v) < 0 ? "text-danger" : undefined);
const SHOWN: Record<Figure, (f: Facts, i: number) => { label: string; text: string; tone?: string } | null> = {
  pe: (f, i) => (f.pe[i] !== null && f.pe[i]! > 0 ? { label: "P/E", text: f.pe[i]!.toFixed(0) } : null),
  ey: (f, i) => (f.ey[i] === null ? null : { label: "Profit", text: f.ey[i]! > 1000 ? "over +1,000%" : whole(f.ey[i]!), tone: toneOf(f.ey[i]!) }),
  rc: (f, i) => (f.rc[i] === null ? null : { label: "Return on capital", text: `${f.rc[i]!.toFixed(0)}%` }),
  de: (f, i) => (f.de[i] === null ? null : { label: "Debt to equity", text: `${f.de[i]!.toFixed(0)}%` }),
  dy: (f, i) => (f.dy[i] === null ? null : { label: "Dividend", text: `${f.dy[i]!.toFixed(1)}%` }),
  mc: (f, i) => (f.mc[i] === null ? null : { label: "Worth", text: f.mc[i]! >= 100_000 ? `₹${(f.mc[i]! / 100_000).toFixed(1)} lakh crore` : `₹${f.mc[i]!.toLocaleString("en-IN")} crore` }),
  y: (f, i) => (f.y[i] === null ? null : { label: "One year", text: whole(f.y[i]!), tone: toneOf(f.y[i]!) }),
};

/** One small dot for each thing looked for: full when the company has it. */
export function Fits({ taste, fits, className }: { taste: Lean[]; fits: boolean[]; className?: string }) {
  return <span aria-hidden className={cn("inline-flex items-center gap-1", className)}>{taste.map((t, i) => <span key={t.id} className={cn("h-2 w-2 rounded-full border-[1.5px]", fits[i] ? "border-mark bg-mark" : "border-border-strong")} />)}</span>;
}
export function fitWords(taste: Lean[], fits: boolean[]): string {
  const missing = taste.filter((_, i) => !fits[i]);
  return !missing.length ? (taste.length === 1 ? taste[0].one : taste.length === 2 ? "Fits both" : `Fits all ${taste.length}`) : missing.length === taste.length ? (taste.length === 2 ? "Neither" : `None of the ${taste.length}`) : missing.length === 1 ? `All but: ${missing[0].one.toLowerCase().replace(/^in (.)/, (_, c: string) => `in ${c.toUpperCase()}`)}` : `Fits ${taste.length - missing.length} of ${taste.length}`;
}

/** The closest companies they have not opened. Opening one, or turning it down, changes the list. */
export function Like({ me, f, list, all, need }: { me: Taste; f: Facts; list: Match[]; all: Match[]; need: number }) {
  const [limit, setLimit] = useState(FIRST), shown = list.slice(0, list.length - limit <= 2 ? list.length : limit), glide = useGlide<HTMLUListElement>(shown.map((m) => m.i).join()), figures = figuresFor(me.you), away = need ? outsideOf(f, all, dayOf(Date.now())) : null;
  const drop = (m: Match) => {
    change((y) => ({ ...y, no: [...y.no.filter((x) => x !== f.s[m.i]), f.s[m.i]] }));
    toast.show({ title: `${f.n[m.i]} is off your list`, description: "Companies like it count for less now.", durationMs: 2600 });
  };
  if (!list.length) return <p className="card p-6 text-sm t-mid">You have opened every company that fits. Switch something off under “What you look for” to widen it.</p>;
  return (
    <>
      <ul ref={glide} className="grid gap-2 lg:grid-cols-2 lg:gap-3">
        {shown.map((m) => {
          const s = f.s[m.i], facts = figures.flatMap((k) => SHOWN[k](f, m.i) ?? []);
          return (
            <li key={s} data-k={s} className="card flex min-w-0 items-stretch">
              <Link href={`/stock/${encodeURIComponent(s)}`} className="group flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 sm:pl-4">
                <StockLogo symbol={s} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2"><span className="truncate text-[15px] font-semibold group-hover:underline">{f.n[m.i]}</span><LiveDelta symbol={s} value={f.d[m.i]} className="shrink-0 text-xs font-medium" /></span>
                  {need > 0 && <span className="mt-0.5 flex items-center gap-2 text-xs t-mid"><Fits taste={me.taste} fits={m.fits} />{fitWords(me.taste, m.fits)}</span>}
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs t-muted">{facts.map((x) => <span key={x.label}>{x.label} <span className={cn("font-medium tabular-nums", x.tone ?? "text-fg")}>{x.text}</span></span>)}</span>
                </span>
              </Link>
              <button type="button" onClick={() => drop(m)} aria-label={`Not for me: ${f.n[m.i]}`} title="Not for me" className="flex w-12 shrink-0 items-center justify-center t-muted hover:text-fg"><X className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {list.length > shown.length && <button type="button" onClick={() => setLimit((n) => n + FIRST)} className="btn-ghost !min-h-11">Show {Math.min(FIRST, list.length - limit)} more</button>}
        {away && (
          <Link href={`/stock/${encodeURIComponent(f.s[away.i])}`} className="card-link group flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg border border-dashed border-border-strong px-3 py-2 text-sm">
            <StockLogo symbol={f.s[away.i]} size="xs" /><span className="min-w-0"><span className="font-medium group-hover:underline">{f.n[away.i]}</span> <span className="t-muted">is nothing like yours. One a day, for a change of view.</span></span>
          </Link>
        )}
      </div>
      <p className="mt-3 t-caption">Alike on these measures, not better. A list like this is a place to start reading, not advice to buy.</p>
    </>
  );
}
