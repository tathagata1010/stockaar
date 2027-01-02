"use client";

import { useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import { asRank } from "@/lib/dots";
import { nth } from "@/lib/ipo-page";

/** One dot for each listing of its board, the best gain first, and this one marked: on day one, and now. */
export function Place({ of, one, now }: { of: number; one: number; now: number }) {
  const [when, setWhen] = useState<"one" | "now">("now"), at = when === "one" ? one : now, rows = Math.ceil(of / 20);
  return (
    <div>
      <div role="group" aria-label="When" className="seg">{([["one", "Day one"], ["now", "Now"]] as const).map(([w, label]) => <button key={w} type="button" aria-pressed={when === w} onClick={() => setWhen(w)}>{label}</button>)}</div>
      <div role="img" aria-label={`${nth(at)} of ${of}`} className="mx-auto mt-3 max-w-md" style={{ height: rows * 17 + 44 }}>
        <DotStage scene={`${of}-${at}`} place={(w, h) => { const { looks } = asRank(of, at, w, h, 20); return [looks[at - 1], ...looks.slice(0, at - 1), ...looks.slice(at)]; }} pace="sweep" className="h-full" />
      </div>
      <p className="t-caption">Best gain first, from the top left. This one is the large dot.</p>
    </div>
  );
}
