"use client";

// How the next hundred cards would divide, a dot for each. It changes with every answer, so what the app is learning is on show while it learns it.
import { DotStage } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { LOOKS } from "@/components/desk/looks";
import { useLearnt } from "@/components/learner/store";
import type { FeatureId } from "@/lib/journeys";
import { ENOUGH, knownInAll, mixOf } from "@/lib/learner";
import { cn } from "@/lib/utils";

/** The tools the cards come from. */
export const DEALT: FeatureId[] = ["market", "results", "calculators", "funds", "investors", "concalls", "flows", "materials", "compare", "scans", "watch", "mood", "rotation", "world", "volume", "dots", "play"];
const ROW = 46;

export function Mix({ rows = 6, title, className }: { rows?: number; title?: string; className?: string }) {
  const l = useLearnt();
  if (!l) return <div className={cn("rounded-lg shimmer", className)} style={{ height: rows * ROW }} />;
  const now = Date.now(), { top, rest } = mixOf(DEALT, l, now, rows - 1), mix = [...top.map((m) => ({ ...m, name: LOOKS[m.id].name })), { id: "rest", n: rest, name: top.length ? "Everything else" : "Anything" }], sure = l.on && (knownInAll(l, now) >= ENOUGH / 2 || Object.keys(l.say).length > 0);
  if (!l.on) return <p className={cn("text-sm t-mid", className)}>Learning is switched off, so the cards come in the same order for you as for anyone.</p>;
  if (!sure) return <div className={className}>{title && <p className="mb-1 text-sm font-semibold">{title}</p>}<p className="text-sm leading-relaxed t-mid">Nothing yet. Every card is as likely as the next. Answer a few and watch this fill.</p></div>;
  return (
    <div className={className}>
      {title && <p className="mb-1 text-sm font-semibold">{title}</p>}
      <div className="relative" style={{ height: mix.length * ROW }}>
        <DotStage
          scene={mix.map((m) => `${m.id}${m.n}`).join()} className="!absolute inset-0"
          place={(w) => mix.flatMap((m, k) => Array.from({ length: m.n }, (_, i) => { const step = Math.min(9, w / Math.ceil(Math.max(...mix.map((x) => x.n)) / 2)); return { x: (Math.floor(i / 2) + 0.5) * step, y: k * ROW + 25 + (i % 2) * step, r: step * 0.4, c: m.id === "rest" ? "soft" : k === 0 ? "mark" : "d1" }; }))}
        />
        {mix.map((m, k) => <p key={k} className="absolute inset-x-0 flex justify-between text-xs" style={{ top: k * ROW }}><span className={m.id === "rest" ? "t-mid" : "font-medium"}>{m.name}</span><Roll value={m.n} text={String(m.n)} className="tabular-nums t-muted" /></p>)}
      </div>
    </div>
  );
}
