"use client";

import { DotStage } from "@/components/anim/DotStage";
import { asRank } from "@/lib/dots";

/** One dot for each fund of its kind, the best return first, and this one marked. */
export function RankDots({ of, at }: { of: number; at: number }) {
  const tall = Math.min(230, Math.ceil(of / 10) * 26 + 44);
  return <div role="img" aria-label={`Number ${at} of ${of}`} className="mx-auto max-w-xs" style={{ height: tall }}><DotStage scene={`rank${of}-${at}`} place={(w, h) => asRank(of, at, w, h).looks} pace="sweep" className="h-full" /></div>;
}
