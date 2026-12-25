"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DotStage } from "@/components/anim/DotStage";
import { StockLogo } from "@/components/StockLogo";
import { asColumns, type Ink } from "@/lib/dots";
import { cn } from "@/lib/utils";

export type SwarmColumn = { label: string; ink: Ink; /** 0 to 1: weaker for a milder kind of the same thing. */ a?: number };
export type SwarmRow = { s: string; n: string; /** Index of its column. */ k: number; /** What is said beside the name when it is tapped. */ v?: string; tone?: "up" | "down"; /** One we have no page for: fainter, and not a link. */ faint?: boolean };

/** Every company as a dot, dropping into the column it belongs to: the shape of a list before anyone reads it. Within a column the first rows stand at the bottom. */
export function ColumnSwarm({ columns, rows, hash = "", hint = "Each dot is a company. Tap one to see which.", className = "h-[268px]" }: { columns: SwarmColumn[]; rows: SwarmRow[]; /** The part of the stock page a dot leads to, such as "#financials". */ hash?: string; hint?: string; className?: string }) {
  const [near, setNear] = useState(false), [picked, setPicked] = useState<number | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); look.disconnect(); } }, { threshold: 0.4 });
    look.observe(box.current!);
    return () => look.disconnect();
  }, []);
  // In the order the columns are filled, so that dot i is company i.
  const { list, counts } = useMemo(() => { const groups = columns.map((_, k) => rows.filter((r) => r.k === k)); return { list: groups.flat(), counts: groups.map((g) => g.length) }; }, [rows, columns]);
  const build = useCallback((w: number, h: number) => asColumns(counts, w, h, { inks: (k) => columns[k].ink, top: 24, foot: 42, most: 5, fill: 0.86 }), [counts, columns]);
  const looks = useCallback((w: number, h: number) => build(w, h).looks.map((l, i) => ({ ...l, a: list[i].faint ? 0.38 : columns[list[i].k].a ?? 1 })), [build, list, columns]);
  const one = picked !== null ? list[picked] : undefined;
  return (
    <div ref={box}>
      <p className="sr-only">{columns.map((c, k) => `${c.label}: ${counts[k]}`).join("; ")}</p>
      <DotStage scene="columns" place={looks} from="top" wait={!near} className={className} onPick={(i, _, tapped) => { if (i !== null || tapped) setPicked(i); }}>
        {({ w, h }) => {
          const { columns: at, looks: dots } = build(w, h);
          return (
            <span aria-hidden>
              {at.map((c, k) => (
                <span key={k} className="pointer-events-none contents">
                  {near && <span className="arrive absolute w-12 text-center text-sm font-medium tabular-nums" style={{ left: c.x - 24, top: c.top - 24, animationDelay: "1500ms" }}>{counts[k]}</span>}
                  <span className="absolute text-center text-[11px] leading-tight t-muted" style={{ left: c.x - c.wide / 2 + 2, width: c.wide - 4, top: h - 36 }}>{columns[k].label}</span>
                </span>
              ))}
              {picked !== null && dots[picked] && <span className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-mark" style={{ left: dots[picked].x, top: dots[picked].y }} />}
            </span>
          );
        }}
      </DotStage>
      <div aria-live="polite" className="mt-2 flex min-h-11 items-center">
        {one?.faint ? <p className="text-sm"><span className="font-medium">{one.n}</span> <span className="t-muted">{one.v ? `${one.v}. ` : ""}We do not cover it.</span></p>
          : one ? <Link href={`/stock/${encodeURIComponent(one.s)}${hash}`} className="flex min-w-0 items-center gap-2.5 text-sm"><StockLogo symbol={one.s} size="sm" /><span className="truncate font-medium underline underline-offset-4">{one.n}</span>{one.v && <span className={cn("shrink-0 tabular-nums", one.tone === "up" ? "text-accent" : one.tone === "down" ? "text-danger" : "t-mid")}>{one.v}</span>}</Link>
          : <p className="text-sm t-muted">{hint}</p>}
      </div>
    </div>
  );
}
