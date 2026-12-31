"use client";

import { DotStage } from "@/components/anim/DotStage";
import type { Look } from "@/lib/dots";

/** Every company we cover as a dot. The ones a search leaves gather on the left in colour, and move as the filters do. `lit` has a 1 for each that matches, in one fixed order. */
export function Sieve({ lit }: { lit: string }) {
  const n = lit.length, matched = [...lit].filter((c) => c === "1").length;
  const place = (w: number, h: number): Look[] => {
    let step = 14;
    while (step > 2 && Math.floor(w / step) * Math.floor(h / step) < n) step -= 0.05;
    const deep = Math.floor(h / step), gap = matched && matched < n ? step : 0;
    let a = 0, b = matched;
    return [...lit].map((c) => { const at = c === "1" ? a++ : b++; return { x: (Math.floor(at / deep) + 0.5) * step + (c === "1" ? 0 : gap), y: ((at % deep) + 0.5) * step, r: step * 0.4, c: c === "1" ? "d1" : "soft", a: c === "1" ? 1 : 0.6 }; });
  };
  return <DotStage scene={lit} place={place} pace="swarm" className="mb-2 h-[58px] max-w-3xl sm:h-[52px]" />;
}
