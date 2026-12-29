"use client";

import Link from "next/link";
import { useState } from "react";
import { GROUPS } from "@/lib/funds/kinds";
import type { GroupId } from "@/lib/funds/types";
import type { KindRow } from "@/lib/funds/view";
import { cn } from "@/lib/utils";

const FILL = { d1: "bg-d1", d2: "bg-d2", d3: "bg-d3", d4: "bg-d4", mark: "bg-mark", soft: "bg-border-strong" } as const;

/** What the middle fund of each kind made a year, all drawn to one scale. */
export function KindRows({ kinds }: { kinds: KindRow[] }) {
  const [group, setGroup] = useState<GroupId>("shares"), [span, setSpan] = useState<1 | 2 | 3>(2), g = GROUPS.find((x) => x.id === group)!, rows = kinds.filter((k) => k.group === group).sort((a, b) => (b.mid[span] ?? -99) - (a.mid[span] ?? -99)), top = Math.max(...kinds.map((k) => Math.abs(k.mid[span] ?? 0)), 1);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="What they hold" className="flex flex-wrap gap-2">{GROUPS.map((x) => <button key={x.id} type="button" className="pill" aria-pressed={x.id === group} onClick={() => setGroup(x.id)}>{x.id === "others" ? "Others" : x.name}</button>)}</div>
        <div role="group" aria-label="Over" className="seg">{([[1, "3 years"], [2, "5 years"], [3, "10 years"]] as const).map(([i, label]) => <button key={i} type="button" aria-pressed={i === span} onClick={() => setSpan(i)}>{label}</button>)}</div>
      </div>
      <p className="mt-3 text-sm t-mid">{g.does}. The middle fund of each kind, percent a year.</p>
      <ul className="card mt-2 divide-y divide-hairline px-3 sm:px-4">
        {rows.map((k, i) => { const v = k.mid[span]; return (
          <li key={k.id}>
            <Link href={`/funds/category/${k.id}`} prefetch={false} className="group grid min-h-14 grid-cols-[minmax(0,1fr)_84px_52px] items-center gap-3 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,220px)_60px]">
              <span className="min-w-0"><span className="block text-sm font-semibold group-hover:underline">{k.name} <span className="font-normal t-muted">{k.count}</span></span><span className="line-clamp-2 text-xs leading-snug t-muted">{k.holds}</span></span>
              <span aria-hidden className="h-2 rounded-full bg-bg-2">{v !== null && <span key={`${group}${span}`} className={cn("bar-in block h-full rounded-full", v < 0 ? "bg-danger" : FILL[g.ink])} style={{ width: `${Math.max(2, (Math.abs(v) / top) * 100)}%`, ["--i" as string]: i }} />}</span>
              <span className="text-right text-sm font-semibold tabular-nums">{v === null ? "–" : `${v.toFixed(1)}%`}</span>
            </Link>
          </li>
        ); })}
      </ul>
    </div>
  );
}
