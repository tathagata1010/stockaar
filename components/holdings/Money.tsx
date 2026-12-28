"use client";

import { useEffect, useMemo, useState } from "react";
import { DotStage, Tags, Words } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import { viewsOf, type ViewId } from "@/lib/holdings/pictures";
import type { Worked } from "@/lib/holdings/work";
import { cn } from "@/lib/utils";

const KEYS: Record<ViewId, string> = {
  companies: "Each dot is one rupee in a hundred. Green is above what you paid, red below.",
  sectors: "Each dot is one rupee in a hundred.",
  gains: "Each dot is one part in a hundred of everything gained and lost.",
};

/** A hundred dots, each one rupee in a hundred, ringed around what they are in. They regroup for each question. */
export function Money({ w }: { w: Worked }) {
  const views = useMemo(() => viewsOf(w), [w]), [id, setId] = useState<ViewId>("companies"), [alive, setAlive] = useState(true);
  const view = views.find((v) => v.id === id) ?? views[0];
  // They hover for a while after each change and then rest.
  useEffect(() => { setAlive(true); const t = setTimeout(() => setAlive(false), 9_000); return () => clearTimeout(t); }, [id]);
  if (!view) return null;
  const scene = `${view.id} ${view.key}`;
  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="t-h3">Where your money is</h2>
        {views.length > 1 && <div className="seg" role="group" aria-label="Group by">{views.map((v) => <button key={v.id} type="button" aria-pressed={v.id === view.id} onClick={() => setId(v.id)}>{v.label}</button>)}</div>}
      </div>
      <DotStage scene={scene} place={(W, H) => view.draw(W, H).looks} alive={alive} className={cn("mt-3 lg:h-auto lg:min-h-[310px] lg:flex-1", view.n <= 3 ? "h-[190px]" : "h-[320px]")}>
        {({ w: W, h: H }) => { const d = view.draw(W, H); return (
          <>
            <div key={scene} aria-hidden className="pointer-events-none absolute inset-0">
              {d.middles.map((m, i) => <span key={i} className="arrive absolute grid h-9 w-14 place-items-center text-sm font-semibold tabular-nums" style={{ left: m.x - 28, top: m.y - 18, animationDelay: `${300 + i * 70}ms` }}>{m.s ? <StockLogo symbol={m.s} size="sm" /> : m.text}</span>)}
            </div>
            <Tags id={scene} tags={d.tags} delay={700} />
          </>
        ); }}
      </DotStage>
      <p aria-live="polite" className="mt-3 min-h-[3rem] font-medium leading-snug sm:min-h-[1.5rem]"><Words text={view.says} /></p>
      <p className="mt-0.5 text-xs t-muted">{KEYS[view.id]}</p>
    </div>
  );
}
