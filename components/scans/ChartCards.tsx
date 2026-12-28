"use client";

import Link from "next/link";
import { LiveDelta, LivePrice } from "@/components/anim/Live";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { useGlide } from "@/lib/hooks/useGlide";
import type { ScanRow } from "@/lib/scans";

/** The past year's price. The dashed line is where it stood a year ago, so above or below reads at a glance. */
function Year({ points }: { points: number[] }) {
  if (points.length < 2) return <p className="grid h-16 place-items-center text-xs t-muted">Too new for a one-year chart</p>;
  const low = Math.min(...points), span = Math.max(...points) - low || 1, y = (v: number) => 94 - ((v - low) / span) * 88, last = points[points.length - 1], up = last >= points[0];
  return (
    <div className={up ? "relative mr-1.5 h-16 text-accent" : "relative mr-1.5 h-16 text-danger"}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
        <line x1="0" x2="100" y1={y(points[0])} y2={y(points[0])} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" className="stroke-border-strong" />
        <path d={points.map((v, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * 100).toFixed(1)} ${y(v).toFixed(1)}`).join("")} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="line-in" />
      </svg>
      <span aria-hidden className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-card" style={{ left: "100%", top: `${y(last)}%` }} />
    </div>
  );
}

/** The same list as pictures. `facts` are the figures the list was sorted and picked by. */
export function ChartCards({ rows, facts, isNew, star }: { rows: ScanRow[]; facts: { label: string; show: (r: ScanRow) => React.ReactNode }[]; isNew: Set<string>; star: (symbol: string) => React.ReactNode }) {
  const list = useGlide<HTMLUListElement>(rows.map((r) => r.s).join());
  return (
    <ul ref={list} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
      {rows.map((r) => (
        <li key={r.s} data-k={r.s} className="card card-link relative min-w-0 p-3 sm:p-4">
          <div className="flex items-center gap-2">
            <StockLogo symbol={r.s} size="xs" />
            <Link prefetch={false} href={`/stock/${r.s}`} className="min-w-0 flex-1 truncate text-sm font-medium after:absolute after:inset-0 hover:underline">{r.n}</Link>
            <span className="relative z-[1] -mr-1.5">{star(r.s)}</span>
          </div>
          <div className="my-3"><Year points={r.sp} /></div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm tabular-nums"><span className="font-semibold"><LivePrice symbol={r.s} value={r.p} /></span><LiveDelta symbol={r.s} value={r.d} /></div>
          <dl className="mt-2 space-y-1 border-t border-hairline pt-2 text-xs tabular-nums sm:text-sm">
            <div className="flex items-baseline justify-between gap-2"><dt className="truncate t-muted">1 year{isNew.has(r.s) && <span className="ml-1.5 rounded bg-bg-2 px-1 text-fg">New</span>}</dt><dd><Delta value={r.r1y} /></dd></div>
            {facts.map((f) => <div key={f.label} className="flex items-baseline justify-between gap-2"><dt className="truncate t-muted">{f.label}</dt><dd className="shrink-0">{f.show(r)}</dd></div>)}
          </dl>
        </li>
      ))}
    </ul>
  );
}
