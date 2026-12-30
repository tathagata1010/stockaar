"use client";

import { useEffect, useRef, useState } from "react";
import { Reel } from "@/components/film/Reel";
import { YEAR_INTRO } from "@/lib/spoken";
import type { Scene } from "@/lib/story";

/** The year in the same player as the company stories. */
export function YearFilm({ year, scenes, line }: { year: number; scenes: Scene[]; line: string }) {
  const [inView, setInView] = useState(true), stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setInView(e.intersectionRatio > 0.45), { threshold: [0, 0.45, 0.9] });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, []);
  return (
    <section ref={stage} aria-label={`${year} in one minute`} className="card flex h-[max(520px,calc(100dvh-15.5rem))] flex-col p-4 sm:h-[680px] sm:p-6">
      <Reel id={`year-${year}`} scenes={scenes} active={inView} intro={YEAR_INTRO(year)} className="flex-1" finish={{ label: "The year, week by week", href: "/market" }}
        head={<div className="mt-3 flex items-baseline justify-between gap-3"><p className="text-lg font-semibold tabular-nums">{year}</p><p className="truncate text-sm t-muted">{line}</p></div>} />
    </section>
  );
}
