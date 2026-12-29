"use client";

// Every mutual fund in India as a dot. The same dots fly into new columns for each question,
// so the answer is a shape before it is a number.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import { loadFunds } from "@/components/funds/store";
import { asColumns, type Ink, type Look } from "@/lib/dots";
import type { Slim } from "@/lib/funds/slim";

/** Group, 5-year return, its benchmark's, yearly cost. In the order of the shared list. */
export type SwarmDot = [group: number, y5: number | null, b5: number | null, cost: number | null];
export type SwarmView = { id: string; label: string; says: string; columns: { label: string; ink: Ink; a?: number; href?: string }[] };

function columnOf(view: string, [g, y5, b5, cost]: SwarmDot): number {
  if (view === "holds") return g;
  if (view === "return") return y5 === null ? -1 : y5 < 0 ? 0 : y5 < 6 ? 1 : y5 < 10 ? 2 : y5 < 15 ? 3 : y5 < 20 ? 4 : 5;
  if (view === "ahead") { if (g !== 0 || y5 === null || b5 === null) return -1; const d = y5 - b5; return d < -2 ? 0 : d <= 0 ? 1 : d <= 2 ? 2 : 3; }
  return cost === null ? -1 : cost < 0.25 ? 0 : cost < 0.5 ? 1 : cost < 1 ? 2 : cost < 1.5 ? 3 : 4;
}

export function FundSwarm({ dots, views }: { dots: SwarmDot[]; views: SwarmView[] }) {
  const [at, setAt] = useState(0), [mine, setMine] = useState(false), [near, setNear] = useState(false), [picked, setPicked] = useState<number | null>(null), [list, setList] = useState<Slim[] | null>(null), box = useRef<HTMLDivElement>(null);
  const view = views[at];
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.3 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  // It shows each view once, then waits to be asked.
  useEffect(() => { if (mine || !near || at >= views.length - 1) return; const t = setTimeout(() => { setPicked(null); setAt(at + 1); }, 5_600); return () => clearTimeout(t); }, [at, mine, near, views.length]);

  const made = useMemo(() => {
    const cols = dots.map((d) => columnOf(view.id, d)), counts = view.columns.map((_, k) => cols.filter((c) => c === k).length), before = counts.map((_, k) => counts.slice(0, k).reduce((a, b) => a + b, 0)), seen = counts.map(() => 0);
    // Where each dot stands among the filled places, or -1 when the view has nothing to say about it.
    return { counts, spot: cols.map((c) => (c < 0 ? -1 : before[c] + seen[c]++)), cols };
  }, [dots, view]);
  const build = useCallback((w: number, h: number) => asColumns(made.counts, w, h, { inks: (k) => view.columns[k].ink, top: 24, foot: 40, most: 4, fill: 0.88 }), [made, view]);
  const place = useCallback((w: number, h: number): Look[] => { const { looks, floor } = build(w, h); return made.spot.map((s, i) => (s < 0 ? { x: ((i * 0.618) % 1) * w, y: floor, r: 0, c: "soft", a: 0 } : { ...looks[s], a: view.columns[made.cols[i]].a ?? 1 })); }, [build, made, view]);
  const pick = (i: number | null, tapped: boolean) => { if (i === null ? tapped : made.spot[i] >= 0) { setPicked(i); if (tapped) setMine(true); if (!list) loadFunds().then((d) => setList(d?.funds ?? null)); } };
  const one = picked !== null ? list?.[picked] : undefined;
  return (
    <div ref={box}>
      <div role="group" aria-label="Sort the dots by" className="flex flex-wrap gap-2">{views.map((v, i) => <button key={v.id} type="button" className="pill" aria-pressed={i === at} onClick={() => { setMine(true); setPicked(null); setAt(i); }}>{v.label}</button>)}</div>
      <p key={view.id} aria-live="polite" className="arrive mt-3 max-w-3xl text-lg leading-relaxed sm:min-h-[3.6rem]">{view.says}</p>
      <p className="sr-only">{view.columns.map((c, k) => `${c.label}: ${made.counts[k]}`).join("; ")}</p>
      <DotStage scene={view.id} place={place} from="top" wait={!near} className="mt-2 h-[300px] sm:h-[330px]" onPick={(i, _, tapped) => pick(i, tapped)}>
        {({ w, h }) => {
          const { columns, looks } = build(w, h), spot = picked !== null ? made.spot[picked] : -1;
          return (
            <span aria-hidden>
              {near && columns.map((c, k) => (
                <span key={`${view.id}${k}`} className="pointer-events-none contents">
                  <span className="arrive absolute w-14 text-center text-sm font-medium tabular-nums" style={{ left: c.x - 28, top: c.top - 24, animationDelay: "1100ms" }}>{made.counts[k].toLocaleString("en-IN")}</span>
                  <span className="absolute text-center text-[11px] leading-tight t-muted" style={{ left: c.x - c.wide / 2 + 1, width: c.wide - 2, top: h - 34 }}>{view.columns[k].label}</span>
                </span>
              ))}
              {spot >= 0 && looks[spot] && <span className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-mark" style={{ left: looks[spot].x, top: looks[spot].y }} />}
            </span>
          );
        }}
      </DotStage>
      <div aria-live="polite" className="mt-1 flex min-h-11 items-center text-sm">
        {one ? <Link href={`/funds/${one.id}`} className="min-w-0"><span className="font-medium underline underline-offset-4">{one.n}</span> <span className="t-muted">{one.y[2] !== null ? `${one.y[2].toFixed(1)}% a year over five` : "under five years old"}{one.cost !== null ? `, charges ${one.cost}%` : ""}</span></Link>
          : <p className="t-muted">{dots.length.toLocaleString("en-IN")} funds, a dot each. Tap one to see which.</p>}
      </div>
    </div>
  );
}
