"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import type { Ink } from "@/lib/dots";
import { MOVES, type Placed } from "@/lib/futures";
import { cn, formatPct } from "@/lib/utils";

export type Span = { id: string; label: string; since: string; rows: Placed[] };
const INKS: Record<Placed["move"], [Ink, number]> = { "buyers-in": ["up", 0.95], "sellers-out": ["up", 0.5], "sellers-in": ["down", 0.95], "buyers-out": ["down", 0.5] };
/** Where each corner's words stand. */
const CORNER: Record<Placed["move"], string> = { "sellers-out": "left-2 top-2", "buyers-in": "right-2 top-2 text-right", "buyers-out": "left-2 bottom-2", "sellers-in": "right-2 bottom-2 text-right" };
const edge = (v: number[]) => { const s = v.map(Math.abs).sort((a, b) => a - b); return Math.max(1, s[Math.floor(s.length * 0.94)] ?? 1); };

/** Every stock with futures, placed by what its price did and whether contracts were opened or closed. Change the span and each flies to its new corner. */
export function FuturesMap({ spans, names }: { spans: Span[]; names: Record<string, string> }) {
  const [at, setAt] = useState(() => Math.max(0, spans.findIndex((s) => s.id === "week"))), [picked, setPicked] = useState<string | null>(null), span = spans[at];
  // One order for all spans, so that a dot stays the same company.
  const order = useMemo(() => [...new Set(spans.flatMap((s) => s.rows.map((r) => r.s)))].sort(), [spans]);
  const place = useCallback((w: number, h: number) => {
    const by = new Map(span.rows.map((r) => [r.s, r])), X = edge(span.rows.map((r) => r.o)), Y = edge(span.rows.map((r) => r.p)), r = w < 480 ? 4 : 5.5, pad = r + 3, head = 44, squash = (v: number, most: number) => Math.max(-1, Math.min(1, Math.sign(v) * Math.sqrt(Math.abs(v) / most)));
    return order.map((s) => {
      const d = by.get(s);
      if (!d) return { x: w / 2, y: h / 2, r: 0, c: "soft" as Ink, a: 0 };
      const [c, a] = INKS[d.move];
      return { x: w / 2 + squash(d.o, X) * (w / 2 - pad), y: h / 2 - squash(d.p, Y) * (h / 2 - head - r), r, c, a };
    });
  }, [span, order]);
  const one = picked ? span.rows.find((r) => r.s === picked) : undefined;
  return (
    <div>
      <div role="group" aria-label="Over how long" className="mb-3 flex flex-wrap items-center gap-2">
        {spans.map((s, i) => <button key={s.id} type="button" className="pill" aria-pressed={i === at} onClick={() => setAt(i)}>{s.label}</button>)}
      </div>
      <div className="relative overflow-hidden rounded-lg border border-hairline">
        <span aria-hidden className="absolute inset-y-0 left-1/2 border-l border-dashed border-border-strong" /><span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-border-strong" />
        {MOVES.map((m) => <p key={m.id} className={cn("pointer-events-none absolute z-10 leading-tight", CORNER[m.id])}><span className="rounded bg-card/85 px-1 text-sm font-semibold">{m.name}</span><span className="mt-0.5 block px-1 text-xs tabular-nums t-muted">{span.rows.filter((r) => r.move === m.id).length} stocks</span></p>)}
        <DotStage scene={span.id} place={place} className="h-[340px] sm:h-[400px] lg:h-[580px]" onPick={(i, _, tapped) => { if (i !== null) setPicked(order[i]); else if (tapped) setPicked(null); }}>
          {({ w, h }) => { const l = picked ? place(w, h)[order.indexOf(picked)] : undefined; return l && l.r > 0 ? <span aria-hidden className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-mark transition-[left,top] duration-700" style={{ left: l.x, top: l.y }} /> : null; }}
        </DotStage>
      </div>
      <p aria-hidden className="mt-1.5 flex justify-between text-xs t-muted"><span>← Contracts closed</span><span className="max-sm:hidden">Higher is a higher price</span><span>Contracts opened →</span></p>
      <div aria-live="polite" className="mt-2 flex min-h-11 items-center">
        {one ? <Link href={`/stock/${encodeURIComponent(one.s)}#futures`} className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm"><StockLogo symbol={one.s} size="sm" /><span className="font-medium underline underline-offset-4">{names[one.s] ?? one.s}</span><span className="tabular-nums t-mid">Price {formatPct(one.p)}, open contracts {formatPct(one.o)}</span></Link>
          : <p className="text-sm t-muted">Each dot is a stock. Tap one to see which.</p>}
      </div>
    </div>
  );
}
