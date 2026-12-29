"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { StockLogo } from "@/components/StockLogo";
import { lineUp } from "@/lib/saved";
import { cn, formatPct } from "@/lib/utils";

const LOGO = 34;

/** Every company somebody follows on one line: who fell to the left, who rose to the right, and where the Nifty stands. */
export function LineUp({ rows, nifty }: { rows: { s: string; today: number | null }[]; nifty: number | null }) {
  const box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(330);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const { spots, edge } = useMemo(() => lineUp(rows, Math.min(0.4, LOGO / Math.max(wide, 200))), [rows, wide]);
  const today = new Map(rows.map((r) => [r.s, r.today])), high = Math.max(0, ...spots.map((s) => s.up)) + 1;
  const mark = nifty === null ? null : Math.max(0, Math.min(1, (nifty / edge + 1) / 2));
  return (
    <figure>
      <div ref={box} className="relative" style={{ height: high * LOGO + 8 }}>
        {spots.map((p, i) => { const v = today.get(p.s) ?? 0; return (
          <Link key={p.s} href={`/stock/${encodeURIComponent(p.s)}`} aria-label={`${p.s}, ${formatPct(v)} today`} className="absolute -translate-x-1/2 transition-[left,bottom] duration-700" style={{ left: `${p.x * 100}%`, bottom: p.up * LOGO + 6 }}>
            <span className={cn("tile-in block rounded-full border-2 bg-card p-px", v > 0 ? "border-accent" : v < 0 ? "border-danger" : "border-border-strong")} style={{ ["--i" as string]: i }}><StockLogo symbol={p.s} size="xs" className="!rounded-full" /></span>
          </Link>
        ); })}
      </div>
      <div aria-hidden className="relative h-1.5 rounded-full bg-bg-2">
        <span className="absolute inset-y-[-3px] left-1/2 w-px bg-border-strong" />
        {mark !== null && <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-brand transition-[left] duration-700" style={{ left: `${mark * 100}%` }} />}
      </div>
      <figcaption className="mt-2 flex items-center justify-between text-xs tabular-nums t-muted">
        <span>−{edge}%</span>
        {nifty !== null && <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />Nifty 50 {formatPct(nifty)}</span>}
        <span>+{edge}%</span>
      </figcaption>
    </figure>
  );
}
