"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePlayback } from "@/components/anim/Playback";
import { DAY, DAY_STARTS, type WorldRow } from "@/lib/world-hours";
import { cn, formatPct } from "@/lib/utils";

const clock = (m: number) => { const t = (m + DAY_STARTS) % DAY, h = Math.floor(t / 60), min = Math.round(t % 60); return `${h % 12 || 12}${min ? `:${String(min).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`; };
const indiaNow = () => { const t = new Date(Date.now() + 5.5 * 3_600_000); return { m: (t.getUTCHours() * 60 + t.getUTCMinutes() - DAY_STARTS + DAY) % DAY, day: new Date(t.getTime() - DAY_STARTS * 60_000).getUTCDay() }; };

/** No session today: a weekend, or its hours have begun and the last price is older than that. */
const shut = (r: WorldRow, now: { m: number; day: number }) => !r.open && (now.day === 0 || now.day === 6 || (now.m > r.from + 20 && r.on < Date.now() - (now.m - r.from + 5) * 60_000));

/** The trading day going round the world, on India's clock. A line runs from the early morning to now, and each market lights up as it opens. */
export function WorldClock({ rows }: { rows: WorldRow[] }) {
  const [now, setNow] = useState<{ m: number; day: number } | null>(null), line = useRef<HTMLSpanElement>(null), time = useRef<HTMLSpanElement>(null), list = useRef<HTMLUListElement>(null);
  useEffect(() => { setNow(indiaNow()); const t = setInterval(() => setNow(indiaNow()), 60_000); return () => clearInterval(t); }, []);
  const film = usePlayback((p) => {
    if (!now) return;
    const m = p * now.m;
    if (line.current) line.current.style.left = `${(m / DAY) * 100}%`;
    if (time.current) time.current.textContent = clock(m);
    list.current?.querySelectorAll<HTMLElement>("[data-row]").forEach((el, i) => { const r = rows[i], to = shut(r, now) ? "shut" : m >= r.to ? "done" : m >= r.from ? "on" : "wait"; if (el.dataset.row !== to) el.dataset.row = to; });
  }, 5, { ready: !!now });
  const minute = now?.m;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (minute !== undefined) film.again(); }, [minute]);
  const most = useMemo(() => Math.max(1, ...rows.map((r) => Math.abs(r.d))), [rows]);
  const say = (r: WorldRow) => (!now ? "" : r.open ? "Open now" : now.day === 0 || now.day === 6 ? "Closed for the weekend" : now.m < r.from ? `Opens ${clock(r.from)}` : now.m < r.to || shut(r, now) ? "Closed today" : `Closed ${clock(r.to)}`);
  return (
    <div ref={film.box}>
      <div aria-hidden className="grid grid-cols-[104px_minmax(0,1fr)_64px] gap-3 sm:grid-cols-[180px_minmax(0,1fr)_72px]">
        <span />
        <div className="relative h-6 text-xs t-muted">
          {[0, 6, 12, 18].map((h) => <span key={h} className={cn("absolute top-0 -translate-x-1/2 whitespace-nowrap", h % 12 === 0 && "max-sm:hidden")} style={{ left: `${(h / 24) * 100}%` }}>{clock(h * 60)}</span>)}
        </div>
        <span />
      </div>
      <div className="relative">
        <ul ref={list}>
          {rows.map((r) => (
            <li key={r.id} data-row="wait" className="group grid min-h-11 grid-cols-[104px_minmax(0,1fr)_64px] items-center gap-3 border-t border-hairline sm:grid-cols-[180px_minmax(0,1fr)_72px]">
              <span className="min-w-0 py-1.5 leading-tight"><span className={cn("block truncate text-sm", r.id === "india" ? "font-semibold" : "font-medium")}>{r.place}</span><span className="block truncate text-xs t-muted"><span className="max-sm:hidden">{r.name}. </span>{say(r)}</span></span>
              <span className="relative block h-full">
                {[r.from, ...(r.to > DAY ? [r.from - DAY] : [])].map((from) => { const a = Math.max(0, from), b = Math.min(DAY, from + r.to - r.from); return <span key={from} className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-border transition-colors duration-500 group-data-[row=on]:bg-mark group-data-[row=done]:bg-d1/45" style={{ left: `${(a / DAY) * 100}%`, width: `${((b - a) / DAY) * 100}%` }} />; })}
              </span>
              <span className={cn("flex items-center justify-end gap-2 text-sm font-medium tabular-nums transition-opacity duration-500 group-data-[row=wait]:opacity-45", r.d >= 0 ? "text-accent" : "text-danger")}><span aria-hidden className="rounded-full bg-current max-sm:hidden" style={{ width: 5 + (Math.abs(r.d) / most) * 9, height: 5 + (Math.abs(r.d) / most) * 9 }} />{formatPct(r.d)}</span>
            </li>
          ))}
        </ul>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-[116px] right-[76px] sm:left-[192px] sm:right-[84px]">
          <span ref={line} className="absolute -top-1 bottom-0 w-0.5 -translate-x-1/2 bg-fg" style={{ left: 0 }}><span ref={time} className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-fg px-1.5 py-0.5 text-xs font-medium tabular-nums text-bg" /></span>
        </div>
      </div>
      <p className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs t-muted"><span className="flex items-center gap-1.5"><i aria-hidden className="h-2.5 w-4 rounded-full bg-mark" />Trading hours, now</span><span className="flex items-center gap-1.5"><i aria-hidden className="h-2.5 w-4 rounded-full bg-d1/45" />Over for the day</span><span className="flex items-center gap-1.5"><i aria-hidden className="h-2.5 w-4 rounded-full bg-border" />Still to come</span></p>
    </div>
  );
}
