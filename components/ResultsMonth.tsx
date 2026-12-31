"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StockLogo } from "@/components/StockLogo";
import { cn } from "@/lib/utils";

export type ResultsDay = { day: string; list: { s: string; n: string }[] };
const DAY = 86_400_000, FIRST = 9;
const at = (d: string) => Date.parse(`${d}T00:00:00Z`), iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const said = (d: string, o: Intl.DateTimeFormatOptions) => new Date(at(d)).toLocaleDateString("en-IN", { ...o, timeZone: "UTC" });

/** The coming weeks as a calendar: the larger the circle, the more companies report that day. Tap a day to see who. */
export function ResultsMonth({ days, today }: { days: ResultsDay[]; today: string }) {
  const by = useMemo(() => new Map(days.map((d) => [d.day, d.list])), [days]);
  const most = Math.max(...days.map((d) => d.list.length)), busiest = days.find((d) => d.list.length === most)!, monday = (t: number) => t - ((new Date(t).getUTCDay() + 6) % 7) * DAY;
  // It opens on the day the heading names.
  const [on, setOn] = useState(busiest.day), [all, setAll] = useState(false);
  const from = monday(at(days[0].day)), weeks = Array.from({ length: Math.min(8, Math.round((monday(at(days.at(-1)!.day)) - from) / (7 * DAY)) + 1) }, (_, w) => Array.from({ length: 7 }, (_, d) => iso(from + (w * 7 + d) * DAY)));
  const list = by.get(on) ?? [], shown = all ? list : list.slice(0, FIRST);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="card p-4 sm:p-5">
        <h2 className="t-h3">{days.filter((d) => d.list.length === most).length > 1 ? "One of the busiest days is" : "The busiest day is"} {said(busiest.day, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <p className="mt-0.5 text-sm t-mid">{most} companies report then. A larger circle is a busier day.</p>
        <div className="mt-4 grid grid-cols-7 text-center">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} aria-hidden className="pb-1 text-xs t-muted">{d}</span>)}
          {weeks.flat().map((d, i) => {
            const n = by.get(d)?.length ?? 0, first = d.endsWith("-01") || i === 0, size = n ? 18 + Math.sqrt(n / most) * 18 : 0;
            return (
              <button key={d} type="button" disabled={!n} aria-pressed={d === on} aria-label={`${said(d, { weekday: "long", day: "numeric", month: "long" })}: ${n || "no"} ${n === 1 ? "company" : "companies"}`} onClick={() => { setOn(d); setAll(false); }}
                className={cn("relative flex h-[3.75rem] flex-col items-center justify-end rounded-lg pb-1 outline-offset-[-2px]", d === on && "bg-bg-2")}>
                <span className={cn("absolute top-1 whitespace-nowrap text-xs tabular-nums", d === today ? "font-semibold text-fg" : n ? "t-mid" : "t-muted opacity-70")}>{first ? said(d, { day: "numeric", month: "short" }) : Number(d.slice(8))}</span>
                {n > 0 && <span className="flex h-9 items-center"><span className={cn("tile-in flex items-center justify-center rounded-full text-[11px] font-semibold leading-none tabular-nums transition-colors", d === on ? "bg-mark text-black" : "bg-d1 text-card")} style={{ width: size, height: size, ["--i" as string]: i / 3 }}>{n}</span></span>}
                {d === today && <span aria-hidden className="absolute bottom-0 h-0.5 w-4 rounded-full bg-mark" />}
              </button>
            );
          })}
        </div>
      </section>
      <section aria-live="polite" className="card p-4 sm:p-5">
        <h2 className="t-h3">{said(on, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <p className="mt-0.5 text-sm t-mid">{list.length} {list.length === 1 ? "company reports" : "companies report, largest first"}</p>
        <ul key={on} className="mt-3 grid gap-x-4 sm:grid-cols-2">
          {shown.map((c, i) => <li key={c.s} className="arrive min-w-0" style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}><Link prefetch={false} href={`/stock/${encodeURIComponent(c.s)}`} className="flex min-h-11 items-center gap-2.5 text-sm hover:underline"><StockLogo symbol={c.s} size="xs" /><span className="truncate">{c.n}</span></Link></li>)}
        </ul>
        {list.length > FIRST && !all && <button type="button" onClick={() => setAll(true)} className="btn-ghost mt-2">Show the other {list.length - FIRST}</button>}
      </section>
    </div>
  );
}
