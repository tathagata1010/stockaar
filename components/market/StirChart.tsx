"use client";

import { useState } from "react";
import type { Stir } from "@/lib/stir";
import { cn } from "@/lib/utils";

const TALL = 62;
const date = (d: string) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }) : "Today");

/** Every session as one bar: sharp rises above the line, sharp falls below. Slide along to read any day. */
export function StirChart({ stir }: { stir: Stir }) {
  const { days, usual } = stir, last = days.length - 1, [at, setAt] = useState(last), most = Math.max(...days.map((d) => Math.max(d.up, d.down)), 1), d = days[at];
  const find = (e: React.PointerEvent<HTMLElement>) => { const box = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(last, Math.floor(((e.clientX - box.left) / box.width) * days.length)))); };
  return (
    <div>
      <div className="flex min-h-6 flex-wrap items-baseline gap-x-3 text-sm" aria-live="polite">
        <span className="font-semibold">{date(d.day)}</span>
        <span className="tabular-nums"><span className="font-medium text-accent">{d.up}</span> <span className="t-mid">up sharply</span></span>
        <span className="tabular-nums"><span className="font-medium text-danger">{d.down}</span> <span className="t-mid">down</span></span>
      </div>
      <div role="slider" tabIndex={0} aria-label="Session" aria-valuemin={0} aria-valuemax={last} aria-valuenow={at} aria-valuetext={`${date(d.day)}: ${d.up} up sharply, ${d.down} down`}
        onKeyDown={(e) => { const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (by) { e.preventDefault(); setAt(Math.max(0, Math.min(last, at + by))); } }}
        onPointerDown={find} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) find(e); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(last); }}
        className="mt-2 flex cursor-crosshair touch-pan-y select-none rounded-sm outline-offset-4">
        {days.map((x, i) => (
          <span key={i} aria-hidden className={cn("relative min-w-0 flex-1", i !== at && at !== last && "opacity-45", i !== at && at === last && "opacity-60")} style={{ height: TALL * 2 + 1, ["--i" as string]: i / 4 }}>
            <span className="absolute inset-x-[12%] flex items-end" style={{ top: 0, height: TALL }}><span className="col-in block w-full rounded-t-[2px] bg-accent" style={{ height: `${(x.up / most) * 100}%` }} /></span>
            <span className="absolute inset-x-0 border-t border-border-strong" style={{ top: TALL }} />
            <span className="absolute inset-x-[12%]" style={{ top: TALL + 1, height: TALL }}><span className="col-in from-top block w-full rounded-b-[2px] bg-danger" style={{ height: `${(x.down / most) * 100}%` }} /></span>
            {i === at && <span className="absolute left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-mark" style={{ top: TALL * 2 + 5 }} />}
          </span>
        ))}
      </div>
      <div className="mt-3 flex justify-between text-xs t-muted"><span>{days[0].day ? new Date(`${days[0].day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" }) : ""}</span><span>usually {usual} a day</span><span>{days[last].day ? new Date(`${days[last].day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" }) : "Today"}</span></div>
    </div>
  );
}
