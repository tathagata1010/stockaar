"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { still } from "@/components/anim/canvas";
import { gain } from "@/lib/ipo-view";
import { hundredOf, pile, scaleOf, type Lap } from "@/lib/ipo-page";
import { cn } from "@/lib/utils";

const rupees = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;

/**
 * ₹100 put into an IPO, followed from the day it was paid to now. Gains fall on top of the pile,
 * and losses sink into the ground. It plays once by itself; a tap takes over.
 */
export function FollowMoney({ laps, lot, lotWords, note }: { laps: Lap[]; lot?: number; lotWords: string; note: string }) {
  const [at, setAt] = useState(0), [whole, setWhole] = useState(false), [near, setNear] = useState(false), box = useRef<HTMLDivElement>(null), touched = useRef(false);
  const paid = laps[0].each, hundreds = useMemo(() => laps.map((l) => hundredOf(l.each, paid)), [laps, paid]), scale = useMemo(() => scaleOf(hundreds), [hundreds]), tall = Math.max(150, Math.min(290, (scale.above + scale.below) * 17 + 60));
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.4 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => {
    if (!near || touched.current || at === laps.length - 1) return;
    if (still()) { setAt(laps.length - 1); return; }
    const t = setTimeout(() => { if (!touched.current) setAt(at + 1); }, at ? 2000 : 1600);
    return () => clearTimeout(t);
  }, [near, at, laps.length]);

  const amount = (i: number) => (whole && lot ? laps[i].each * lot : hundreds[i]), more = amount(at) - amount(0), place = useCallback((w: number, h: number) => pile(hundreds[at], scale, w, h).looks, [hundreds, at, scale]);
  return (
    <section aria-label="What the money became" className="card p-4 sm:p-6">
      {lot && (
        <div role="group" aria-label="How much" className="seg max-w-full">
          {([[false, "₹100"], [true, lotWords]] as const).map(([v, label]) => <button key={label} type="button" aria-pressed={whole === v} onClick={() => setWhole(v)}>{label}</button>)}
        </div>
      )}
      <h2 className="tell-say mt-4"><span className="t-mid">{laps[at].lead}</span> <Roll value={amount(at)} text={rupees(amount(at))} className={cn("tabular-nums", more > 0.5 ? "text-accent" : more < -0.5 && "text-danger")} />.</h2>
      <div ref={box} className="mt-2" style={{ height: tall }}>
        <DotStage scene={laps[at].id} place={place} from="top" wait={!near} className="h-full">
          {({ w, h }) => {
            const p = pile(hundreds[at], scale, w, h);
            return (
              <span aria-hidden className="pointer-events-none">
                <span className="absolute border-t-2 border-border-strong" style={{ left: p.left, width: p.right - p.left, top: p.ground + (scale.below ? 5 : 1) }} />
                {at > 0 && Math.abs(hundreds[at] - 100) >= 1 && <span key={at} className={cn("arrive absolute text-sm font-semibold", more > 0 ? "text-accent" : "text-danger")} style={{ right: w - p.right, animationDelay: "650ms", ...(more > 0 ? { top: 0 } : { bottom: 0 }) }}>{rupees(Math.abs(more))} {more > 0 ? "gained" : "lost"}</span>}
              </span>
            );
          }}
        </DotStage>
      </div>
      <div role="group" aria-label="Which moment" className="mt-4 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${laps.length}, minmax(0, 1fr))` }}>
        {laps.map((l, i) => (
          <button key={l.id} type="button" aria-pressed={i === at} onClick={() => { touched.current = true; setNear(true); setAt(i); }} className={cn("min-h-11 min-w-0 rounded-md border px-1.5 py-2 text-left sm:px-3", i === at ? "border-fg bg-bg-2" : "border-border")}>
            <span className="block text-xs leading-tight t-muted">{l.tab}</span>
            <span className="mt-0.5 block truncate text-sm font-semibold tabular-nums">{rupees(amount(i))}</span>
            <span className={cn("block text-xs tabular-nums", hundreds[i] > 100 ? "text-accent" : hundreds[i] < 100 ? "text-danger" : "t-muted")}>{i ? gain(Math.round((l.each / paid - 1) * 1000) / 10) : `at ₹${paid.toLocaleString("en-IN")}`}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 t-caption">Each dot is ₹{scale.unit} of every ₹100. {note}</p>
    </section>
  );
}
