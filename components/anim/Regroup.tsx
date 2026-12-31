"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DotStage, Words } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import { useKept } from "@/components/saved/store";
import { Segmented } from "@/components/ui/ViewPanel";
import { asColumns, type Look } from "@/lib/dots";
import type { Grouped } from "@/lib/regroup";
import { cn } from "@/lib/utils";

const FOOT = 42;

/**
 * The same companies, one question after another: each tap sends every dot to where it belongs
 * under the next question, with the answer in words above. A dot that was tapped stays marked,
 * so one company can be followed from answer to answer. The reader's own are marigold.
 */
export function Regroup({ data, label, noun = "company", hint, hash = "", className = "h-[268px]" }: { data: Grouped; /** What the buttons choose between. */ label: string; noun?: string; /** In place of the usual line about tapping a dot. */ hint?: string; hash?: string; className?: string }) {
  const { questions, rows } = data;
  const [q, setQ] = useState(0), [near, setNear] = useState(false), [picked, setPicked] = useState<number | null>(null), box = useRef<HTMLDivElement>(null);
  const kept = useKept(), mine = useMemo(() => { const k = new Set((kept ?? []).map((x) => x.s)); return new Set(rows.flatMap((r, i) => (r.s && k.has(r.s) ? [i] : []))); }, [kept, rows]);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.3 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);

  const { columns } = questions[q];
  /** Row numbers in the order the columns are filled. */
  const { order, counts } = useMemo(() => { const groups = columns.map((_, k) => rows.flatMap((r, i) => (r.k[q] === k ? [i] : []))); return { order: groups.flat(), counts: groups.map((g) => g.length) }; }, [columns, rows, q]);
  const build = useCallback((w: number, h: number) => {
    const made = asColumns(counts, w, h, { inks: (k) => columns[k].ink, top: 24, foot: FOOT, ...(w > 700 ? { most: 8, fill: 0.5 } : { most: 5, fill: 0.86 }) });
    // Dot i is always row i. One without a figure waits, unseen, under the floor.
    const looks: Look[] = rows.map(() => ({ x: w / 2, y: h + 12, r: 0, c: "soft", a: 0 }));
    order.forEach((i, n) => { const l = made.looks[n], own = mine.has(i); looks[i] = { ...l, r: own ? l.r * 1.18 : l.r, c: own ? "mark" : l.c, a: own ? 1 : columns[rows[i].k[q]].a ?? 1 }; });
    return { looks, at: made.columns };
  }, [counts, columns, order, rows, mine, q]);

  const one = picked === null ? undefined : rows[picked], shown = one && one.k[q] >= 0, stock = one?.s && one.href !== null;
  const words = one && <><span className="min-w-0"><span className={cn("block truncate font-medium", one.href !== null && "underline underline-offset-4")}>{one.n}</span><span className="line-clamp-2 t-mid">{shown ? one.v[q] : "No figure for this one"}</span></span></>;
  return (
    <div ref={box}>
      {questions.length > 1 && <Segmented label={label} options={questions} value={questions[q].id} onChange={(id) => setQ(questions.findIndex((x) => x.id === id))} className="max-w-full" />}
      <p aria-live="polite" className="mt-3 min-h-[3.1rem] max-w-2xl font-medium leading-snug sm:min-h-0"><Words text={questions[q].says} /></p>
      <p className="sr-only">{columns.map((c, k) => `${c.label}: ${counts[k]}`).join("; ")}</p>
      <DotStage scene={`${q}:${mine.size}`} place={(w, h) => build(w, h).looks} from="top" wait={!near} className={cn("mt-2", className)} onPick={(i, _, tapped) => { if (i !== null || tapped) setPicked(i); }}>
        {({ w, h }) => {
          const { looks, at } = build(w, h), dot = picked !== null && shown ? looks[picked] : null;
          return (
            <span aria-hidden>
              {near && at.map((c, k) => (
                <span key={`${q}-${k}`} className="pointer-events-none contents">
                  <span className="arrive absolute w-[48px] text-center text-sm font-medium tabular-nums" style={{ left: c.x - 24, top: c.top - 24, animationDelay: "900ms" }}>{counts[k]}</span>
                  <span className={cn("arrive absolute line-clamp-3 text-center leading-tight t-muted", columns.length > 7 ? "text-[11px] tracking-tight" : "on-chart")} style={{ left: c.x - c.wide / 2 + 1, width: c.wide - 2, top: h - FOOT + 6 }}>{columns[k].label}</span>
                </span>
              ))}
              {dot && <span className="pointer-events-none absolute left-0 top-0 -ml-2 -mt-2 h-4 w-4 rounded-full border-[2.5px] border-mark transition-transform duration-700 ease-out motion-reduce:transition-none" style={{ transform: `translate(${dot.x}px, ${dot.y}px)` }} />}
            </span>
          );
        }}
      </DotStage>
      <div aria-live="polite" className="mt-3 flex min-h-12 items-center text-sm">
        {!one ? hint ? <p className="t-muted">{hint}</p> : <p className="t-muted">Each dot is one {noun}. Tap one{questions.length > 1 ? ", then change the question and follow it" : " to see which"}.{mine.size > 0 && " The marigold ones are on your list."}</p>
          : one.href === null ? <div className="min-w-0">{words}</div>
          : <Link prefetch={false} href={one.href ?? `/stock/${encodeURIComponent(one.s)}${hash}`} className="flex min-w-0 items-center gap-2.5">{stock && <StockLogo symbol={one.s} size="sm" />}{words}</Link>}
      </div>
    </div>
  );
}
