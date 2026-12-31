"use client";

import { useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import type { Look } from "@/lib/dots";

const MOST = 60;

/** Drag to how many companies you follow, and see how far a free account goes. */
export function PlanDots({ free }: { free: number }) {
  const [n, setN] = useState(12), over = Math.max(0, n - free);
  const place = (w: number, h: number): Look[] => {
    const across = w > 420 ? 20 : 15, step = Math.min(w / across, h / (MOST / across)), r = step * 0.36, x0 = (w - step * across) / 2, y0 = (h - (step * MOST) / across) / 2;
    return Array.from({ length: MOST }, (_, i) => ({ x: x0 + ((i % across) + 0.5) * step, y: y0 + (Math.floor(i / across) + 0.5) * step, r: i < n ? r : r * 0.45, c: i >= n ? "soft" as const : i < free ? "d1" as const : "mark" as const, a: i < n ? 1 : 0.6 }));
  };
  return (
    <section aria-labelledby="plan-dots" className="card grid items-center gap-x-8 gap-y-3 p-4 sm:grid-cols-2 sm:p-5">
      <div>
        <h2 id="plan-dots"><label htmlFor="plan-n" className="text-sm t-mid">How many companies do you want on your watchlist?</label></h2>
        <p className="mt-1 text-3xl font-semibold tabular-nums">{n}</p>
        <input id="plan-n" type="range" className="slider mt-1 w-full" style={{ ["--at" as string]: `${((n - 1) / (MOST - 1)) * 100}%` }} min={1} max={MOST} value={n} onChange={(e) => setN(+e.target.value)} />
        <p aria-live="polite" className="mt-2 min-h-[2.8rem] font-medium leading-snug">{over ? `${free} fit in a free account. The other ${over} would need Pro, which is not on sale yet.` : "They all fit in a free account."}</p>
      </div>
      <DotStage scene={String(n)} place={place} pace="snap" className="h-[104px] sm:h-[120px]" />
    </section>
  );
}
