"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { DotStage, Words } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import { Segmented } from "@/components/ui/ViewPanel";
import { asOrbits } from "@/lib/dots";
import type { Holders } from "@/lib/holders";
import { signed } from "@/lib/regroup";
import { cn } from "@/lib/utils";

const WORDS = 58, CORE = 25;

/** Well-known shareholders, each with a ring of dots: one for every company they hold, green where its price is up. */
export function HolderRings({ data }: { data: Holders }) {
  const { spans, holders } = data;
  const [q, setQ] = useState(spans.length - 1), [near, setNear] = useState(false), [picked, setPicked] = useState<number | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.3 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  const flat = holders.flatMap((h) => h.held);
  /** The companies that are up come first round each ring, so the green part can be read like a clock. */
  const build = useCallback((w: number, h: number) => {
    const made = asOrbits(holders.map((x) => ({ n: x.held.length, ink: "soft" })), w, h, w < 560 ? 3 : 6, { core: CORE, words: WORDS });
    const looks = flat.map(() => made.looks[0]);
    let from = 0;
    for (const x of holders) {
      x.held.map((c, i) => ({ i: from + i, v: c.v[q] })).sort((a, b) => (b.v ?? -999) - (a.v ?? -999)).forEach(({ i, v }, n) => { looks[i] = { ...made.looks[from + n], c: v === null ? "soft" : v > 0 ? "up" : "down" }; });
      from += x.held.length;
    }
    return { looks, middles: made.middles };
  }, [holders, flat, q]);
  const one = picked === null ? null : flat[picked];
  return (
    <div ref={box}>
      <Segmented label="Period" options={spans} value={spans[q].id} onChange={(id) => setQ(spans.findIndex((s) => s.id === id))} />
      <p aria-live="polite" className="mt-3 min-h-[3.1rem] max-w-2xl font-medium leading-snug sm:min-h-0"><Words text={spans[q].says} /></p>
      <DotStage scene={String(q)} place={(w, h) => build(w, h).looks} wait={!near} className={cn("mt-3 sm:h-[190px]", holders.length > 3 ? "h-[340px]" : "h-[176px]")} onPick={(i, _, tapped) => { if (i !== null || tapped) setPicked(i); }}>
        {({ w, h }) => {
          const { looks, middles } = build(w, h), dot = picked === null ? null : looks[picked];
          return (
            <>
              {holders.map((x, i) => (
                <Link key={x.slug} prefetch={false} href={`/investors/${x.slug}`} aria-label={`${x.name}: ${x.held.length} companies, ${x.up[q]} of them up`}>
                  <span aria-hidden className="absolute flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-bg-2 text-sm font-semibold" style={{ left: middles[i].x, top: middles[i].y }}>{x.name.split(/\s+/).map((p) => p[0]).filter((_, k, l) => k === 0 || k === l.length - 1).join("")}</span>
                  <span className="absolute -translate-x-1/2 text-center text-xs leading-tight" style={{ left: middles[i].x, top: middles[i].below, width: middles[i].wide - 6 }}><span className="line-clamp-2 font-medium">{x.name}</span><span className="tabular-nums t-muted">{x.up[q]} of {x.held.length} up</span></span>
                </Link>
              ))}
              {dot && <span aria-hidden className="pointer-events-none absolute left-0 top-0 -ml-2 -mt-2 h-4 w-4 rounded-full border-[2.5px] border-mark transition-transform duration-700 ease-out motion-reduce:transition-none" style={{ transform: `translate(${dot.x}px, ${dot.y}px)` }} />}
            </>
          );
        }}
      </DotStage>
      <div aria-live="polite" className="mt-2 flex min-h-11 items-center text-sm">
        {one ? <Link prefetch={false} href={`/stock/${encodeURIComponent(one.s)}#shareholding`} className="flex min-w-0 items-center gap-2.5"><StockLogo symbol={one.s} size="sm" /><span className="truncate font-medium underline underline-offset-4">{one.n}</span>{one.v[q] !== null && <span className={cn("shrink-0 tabular-nums", one.v[q]! > 0 ? "text-accent" : "text-danger")}>{signed(one.v[q]!)}</span>}</Link>
          : <p className="t-muted">Each dot is a company they hold. Tap a dot, or a name to see everything.</p>}
      </div>
    </div>
  );
}
