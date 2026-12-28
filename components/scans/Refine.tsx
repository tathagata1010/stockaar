"use client";

import Link, { useLinkStatus } from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import type { Next, Step } from "@/lib/screen-next";
import { cn } from "@/lib/utils";

/** What sets a list apart, and the next questions worth asking of it, each with the number it leaves. */
export function Refine({ next, total }: { next: Next; total: number }) {
  const steps = next.narrow.length ? next.narrow : next.loosen;
  if (!steps.length && !next.stands.length) return null;
  const most = Math.max(total, ...steps.map((s) => s.count));
  return (
    <section aria-label="Where to take this list" className="mb-5">
      {next.stands.length > 0 && <p className="max-w-3xl text-sm leading-relaxed t-mid">{next.stands.join(" ")}</p>}
      {steps.length > 0 && (
        <>
          <h3 className={cn("t-label", next.stands.length > 0 && "mt-4")}>{next.narrow.length ? "Narrow it down" : "Let one go, and more come back"}</h3>
          <ul className="-mx-4 mt-2 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
            {steps.map((s, i) => <li key={s.key} className="arrive w-[230px] shrink-0 snap-start scroll-ml-4 sm:w-auto" style={{ animationDelay: `${i * 70}ms` }}><Tile step={s} most={most} /></li>)}
          </ul>
        </>
      )}
    </section>
  );
}

function Tile({ step: s, most }: { step: Step; most: number }) {
  return (
    <Link prefetch={false} scroll={false} href={`/screener?${new URLSearchParams(s.params)}`} className="card card-link group flex h-full flex-col p-3.5">
      <span className="flex items-start justify-between gap-2"><span className="text-sm font-medium leading-snug">{s.says}</span><Go /></span>
      {s.why && <span className="mt-0.5 text-xs leading-snug t-muted">{s.why}</span>}
      <span className="mt-auto flex items-center gap-2.5 pt-3">
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${Math.max(3, (s.count / most) * 100)}%` }} /></span>
        <span className="shrink-0 text-sm tabular-nums"><span className="font-semibold">{s.count}</span> <span className="t-muted">{s.count === 1 ? "stock" : "stocks"}</span></span>
      </span>
    </Link>
  );
}

function Go() {
  const { pending } = useLinkStatus();
  return pending ? <Loader2 aria-label="Loading" className="mt-0.5 h-4 w-4 shrink-0 animate-spin t-muted" /> : <ArrowRight aria-hidden className="mt-0.5 h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />;
}
