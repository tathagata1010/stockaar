"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DotStage, Words } from "@/components/anim/DotStage";
import { Segmented } from "@/components/ui/ViewPanel";
import type { Look } from "@/lib/dots";
import { signed } from "@/lib/regroup";
import type { Tug } from "@/lib/sector-tug";
import { cn } from "@/lib/utils";

const ROW = 46, DEEP = 5;

/** Every sector as a tug of war: its companies that fell on the left, those that rose on the right. Another period sends each dot to its new side and puts the sectors in their new order. */
export function SectorTug({ tug }: { tug: Tug }) {
  const { spans, sectors, rows } = tug;
  const [q, setQ] = useState(0), [near, setNear] = useState(false), [picked, setPicked] = useState<number | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  /** Which line each sector is on. */
  const line = useMemo(() => { const out: number[] = []; sectors.map((s, i) => ({ i, v: s.avg[q] })).sort((a, b) => b.v - a.v).forEach((x, at) => { out[x.i] = at; }); return out; }, [sectors, q]);
  const widest = useMemo(() => Math.max(1, ...spans.flatMap((_, p) => sectors.flatMap((_, k) => [1, -1].map((side) => rows.filter((r) => r.k === k && r.v[p] !== null && (r.v[p]! > 0 ? 1 : -1) === side).length)))), [spans, sectors, rows]);
  const place = useCallback((w: number): Look[] => {
    const left = w < 520 ? 104 : 190, right = w - (w < 520 ? 54 : 76), middle = (left + right) / 2, step = Math.min(7, ((right - left) / 2 - 5) / Math.ceil(widest / DEEP)), out: Look[] = rows.map(() => ({ x: middle, y: 0, r: 0, c: "soft", a: 0 }));
    sectors.forEach((_, k) => {
      const mid = line[k] * ROW + ROW / 2;
      for (const side of [1, -1]) {
        // The mildest moves stand nearest the middle.
        rows.flatMap((r, i) => (r.k === k && r.v[q] !== null && (r.v[q]! > 0 ? 1 : -1) === side ? [{ i, v: Math.abs(r.v[q]!) }] : [])).sort((a, b) => a.v - b.v).forEach(({ i, v }, n) => {
          out[i] = { x: middle + side * (4 + step * (Math.floor(n / DEEP) + 0.5)), y: mid + ((n % DEEP) - (DEEP - 1) / 2) * step, r: step * 0.42, c: side > 0 ? "up" : "down", a: v > spans[q].big ? 1 : v > spans[q].big / 2 ? 0.75 : 0.5 };
        });
      }
    });
    return out;
  }, [rows, sectors, line, q, widest, spans]);
  const one = picked === null ? null : rows[picked];
  return (
    <div>
      <Segmented label="Period" options={spans} value={spans[q].id} onChange={(id) => { setQ(spans.findIndex((s) => s.id === id)); setPicked(null); }} />
      <p aria-live="polite" className="mt-3 min-h-[3.1rem] max-w-2xl font-medium leading-snug sm:min-h-0"><Words text={spans[q].says} /></p>
      <div aria-hidden className="mt-3 flex justify-center gap-5 text-xs t-muted"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-danger" />fell</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" />rose</span></div>
      <div ref={box} className="relative mt-1" style={{ height: sectors.length * ROW }}>
        <DotStage scene={String(q)} place={place} wait={!near} className="h-full" onPick={(i, _, tapped) => { if (i !== null || tapped) setPicked(i); }}>
          {({ w, h }) => {
            const at = picked === null ? null : place(w)[picked], wide = 210;
            return (
              <>
                {at && one && one.v[q] !== null && (
                  <Link prefetch={false} href={`/stock/${encodeURIComponent(one.s)}`} className="arrive absolute z-10 flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-sm" style={{ width: wide, left: Math.max(0, Math.min(w - wide, at.x - wide / 2)), top: at.y > h - 70 ? at.y - 52 : at.y + 10 }}>
                    <span className="truncate font-medium underline underline-offset-4">{one.n}</span><span className={cn("shrink-0 tabular-nums", one.v[q]! > 0 ? "text-accent" : "text-danger")}>{signed(one.v[q]!)}</span>
                  </Link>
                )}
                {at && <span aria-hidden className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-mark" style={{ left: at.x, top: at.y }} />}
              </>
            );
          }}
        </DotStage>
        <ul className="pointer-events-none absolute inset-0">
          {sectors.map((s, k) => (
            <li key={s.name} className="absolute inset-x-0 top-0 flex items-center justify-between border-b border-hairline text-sm transition-transform duration-700 ease-out motion-reduce:transition-none" style={{ height: ROW, transform: `translateY(${line[k] * ROW}px)` }}>
              <Link href={`/sectors/${encodeURIComponent(s.name)}`} className="pointer-events-auto flex h-full w-[100px] items-center font-medium leading-tight hover:underline sm:w-[180px]"><span className="line-clamp-2">{s.name}</span></Link>
              <span className={cn("w-[52px] text-right font-medium tabular-nums", s.avg[q] > 0 ? "text-accent" : "text-danger")}>{signed(s.avg[q], Math.abs(s.avg[q]) < 10 ? 1 : 0)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-sm t-muted">Each dot is a company, deeper for a larger move. Tap a dot for its name, or a sector to open it. The figure is the average move.</p>
    </div>
  );
}
