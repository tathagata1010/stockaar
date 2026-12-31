"use client";

import { DotStage } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import { asOrbits, type Look } from "@/lib/dots";

export type Talk = { s: string; n: string; posts: number; headlines: number };
const WORDS = 44;

/** What people are talking about: a dot for every post and headline, flying round the company it names. */
export function TalkRings({ list }: { list: Talk[] }) {
  const parts = list.map((t) => ({ n: t.posts + t.headlines, ink: "d4" as const }));
  const build = (w: number, h: number) => {
    const made = asOrbits(parts, w, h, w < 560 ? 3 : 6, { core: 24, words: WORDS }), kinds = list.flatMap((t) => [...Array.from({ length: t.posts }, () => "d3" as const), ...Array.from({ length: t.headlines }, () => "d4" as const)]);
    return { ...made, looks: made.looks.map((l, i): Look => ({ ...l, r: Math.min(l.r, 4), c: kinds[i] })) };
  };
  return (
    <DotStage scene="talk" place={(w, h) => build(w, h).looks} className="h-[264px] sm:h-[140px]">
      {({ w, h }) => build(w, h).middles.map((m, i) => (
        <a key={list[i].s} href={`#talk-${list[i].s}`} aria-label={`${list[i].n}: ${parts[i].n} mentions`}>
          <span className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: m.x, top: m.y }}><StockLogo symbol={list[i].s} size="sm" /></span>
          <span className="absolute -translate-x-1/2 text-center text-xs leading-tight" style={{ left: m.x, top: m.below, width: m.wide - 6 }}><span className="line-clamp-2 font-medium">{list[i].n}</span></span>
        </a>
      ))}
    </DotStage>
  );
}
