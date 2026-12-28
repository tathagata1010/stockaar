"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { Roll } from "@/components/anim/Roll";
import { COVER } from "@/components/holdings/Rows";
import { hasAny, rupees, signed, today, useBook, useHidden, useSaved } from "@/components/holdings/store";
import { StockLogo } from "@/components/StockLogo";
import { workOut, type Worked } from "@/lib/holdings/work";
import { usePulse } from "@/lib/live";
import { cn, formatPct } from "@/lib/utils";

const tone = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");

/** Someone's own holdings, for a page that is not about them. Null for everyone who has not added any, who load nothing extra. */
function useMine(): { w: Worked; hidden: boolean } | null {
  const saved = useSaved(), mine = hasAny(saved) && !saved.sample, { book } = useBook(mine), pulse = usePulse(), [hidden] = useHidden();
  const w = useMemo(() => (mine && book ? workOut(saved, book, (s) => pulse?.stocks[s], today()) : null), [mine, saved, book, pulse]);
  return w && { w, hidden };
}

/** On a company's page: what you hold of it. */
export function YouHold({ symbol }: { symbol: string }) {
  const m = useMine(), h = m?.w.holdings.find((x) => x.s === symbol), sold = m?.w.sold.find((x) => x.s === symbol);
  if (!m || (!h && !sold)) return null;
  return (
    <Link href="/tools/portfolio" className="card-link sheet-in mt-3 flex max-w-md items-center gap-3 rounded-lg border border-border px-3.5 py-2.5 text-sm">
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-mark" />
      {h ? <span className="min-w-0 flex-1 leading-snug">You hold {m.hidden ? "this" : `${h.q.toLocaleString("en-IN", { maximumFractionDigits: 2 })}, worth ${rupees(h.value)}`}. <span className="whitespace-nowrap"><span className={cn("font-medium tabular-nums", tone(h.gain))}>{formatPct(h.gainPct)}</span> <span className="t-muted">since you bought</span></span></span>
        : <span className="min-w-0 flex-1 leading-snug">You sold this. {sold!.since !== null && <>It has moved <span className="font-medium tabular-nums">{sold!.since > 0 ? "+" : ""}{Math.round(sold!.since)}%</span> since.</>}</span>}
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted" />
    </Link>
  );
}

/** On the home page: what it is all worth, and which holding moved it most today. */
export function YourMoney({ className }: { className?: string }) {
  const m = useMine();
  if (!m || !m.w.holdings.length) return null;
  const { w, hidden } = m, mover = [...w.holdings].sort((a, b) => Math.abs(b.today) - Math.abs(a.today))[0];
  return (
    <Link href="/tools/portfolio" className={cn("card sheet-in group flex items-center gap-4 p-4", className)}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm t-muted">Your portfolio</span>
        <span className="flex flex-wrap items-baseline gap-x-3">{hidden ? <span className="text-xl font-semibold">{COVER}</span> : <Roll value={w.value} text={rupees(w.value)} tint className="text-xl font-semibold tabular-nums" />}<span className={cn("text-sm font-medium tabular-nums", tone(w.today))}>{hidden ? formatPct(w.todayPct) : `${signed(w.today)} (${formatPct(w.todayPct)})`}</span></span>
      </span>
      {mover && Math.abs(mover.today) >= 1 && <span className="flex items-center gap-2 text-sm"><StockLogo symbol={mover.s} size="sm" /><span className="leading-tight max-[379px]:hidden"><span className="block t-muted">Moved it most</span><span className={cn("font-medium tabular-nums", tone(mover.today))}>{formatPct((mover.today / (mover.value - mover.today || 1)) * 100)}</span></span></span>}
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
