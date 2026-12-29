"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Play } from "lucide-react";
import { PlayBar, usePlayback } from "@/components/anim/Playback";
import { indexHref } from "@/lib/index-links";
import type { SectorRace as Race } from "@/lib/sector-race";
import { cn } from "@/lib/utils";

const ROW = 34, WAIT = 0.02;
const rupees = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const place = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

/** Ten years in twenty seconds: the same ₹10,000 in every sector, the bars overtaking each other. Pick one first and see how it did. */
export function SectorRace({ race }: { race: Race }) {
  const { weeks, rows, events } = race, last = weeks.length - 1;
  const [pick, setPick] = useState<string | null>(null), [begun, setBegun] = useState(false);
  const list = useRef<HTMLUListElement>(null), date = useRef<HTMLSpanElement>(null), note = useRef<HTMLSpanElement>(null);

  // One sector passes another only once it is clearly ahead, and then glides past, so two that run level do not keep swapping places.
  const order = useMemo(() => {
    let line = rows.map((_, i) => i);
    const raw = weeks.map((_, k) => {
      if (k === last) line = [...line].sort((a, b) => rows[b].v[k] - rows[a].v[k]);
      else for (let swapped = k > 0; swapped;) { swapped = false; for (let n = 0; n < line.length - 1; n++) if (rows[line[n + 1]].v[k] > rows[line[n]].v[k] * 1.015) { [line[n], line[n + 1]] = [line[n + 1], line[n]]; swapped = true; } }
      const at = new Array<number>(rows.length); line.forEach((i, n) => { at[i] = n; }); return at;
    });
    return raw.map((own, k) => (k === 0 || k === last ? own : rows.map((_, i) => { const near = raw.slice(Math.max(0, k - 1), k + 2); return near.reduce((a, r) => a + r[i], 0) / near.length; })));
  }, [weeks, rows, last]);
  const final = useMemo(() => rows.map((r, i) => ({ ...r, i, at: order[last][i] })).sort((a, b) => a.at - b.at), [rows, order, last]);

  const film = usePlayback((p) => {
    const f = p < WAIT ? 0 : ((p - WAIT) / (1 - WAIT)) * last, k = Math.min(last - 1, Math.floor(f)), t = f - k, items = list.current?.children;
    if (!items) return;
    const now = rows.map((r) => r.v[k] + (r.v[k + 1] - r.v[k]) * t), most = Math.max(...now);
    rows.forEach((_, i) => {
      const el = items[i] as HTMLElement, y = order[k][i] + (order[k + 1][i] - order[k][i]) * t;
      el.style.transform = `translateY(${y * ROW}px)`;
      (el.querySelector("[data-bar]") as HTMLElement).style.transform = `scaleX(${now[i] / most})`;
      (el.querySelector("[data-sum]") as HTMLElement).textContent = rupees(now[i]);
    });
    const near = Math.round(f), told = events.findLast((e) => e.i <= near && near - e.i < 22);
    if (date.current) date.current.textContent = new Date(weeks[near]).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
    if (note.current) { note.current.textContent = told ? `${new Date(told.on).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })}: ${told.text}` : ""; note.current.style.opacity = told ? "1" : "0"; }
  }, 24, { auto: false });
  const end = film.done && !film.playing, fresh = !begun && !end;

  const led = useMemo(() => { const turns = new Map<string, number>(); weeks.forEach((_, k) => { const top = rows.reduce((a, b) => (b.v[k] > a.v[k] ? b : a)).id; turns.set(top, (turns.get(top) ?? 0) + 1); }); return [...turns.values()].filter((n) => n >= 13).length; }, [weeks, rows]);
  const won = final[0], lost = final.at(-1)!, mine = final.find((r) => r.id === pick), market = final.find((r) => r.all);
  const verdict = mine
    ? `${mine.name} came ${place(mine.at + 1)} of ${rows.length}: ₹10,000 became ${rupees(mine.v[last])}.${mine.id === won.id ? " You picked the winner." : ` ${won.name} won with ${rupees(won.v[last])}.`}`
    : `${won.name} turned ₹10,000 into ${rupees(won.v[last])}. ${lost.name} turned it into ${rupees(lost.v[last])}${market ? `, and the Nifty 50 into ${rupees(market.v[last])}` : ""}. ${led} of them have had at least half a year in front.`;
  return (
    <div ref={film.box}>
      <div className="flex h-[3.75rem] flex-col items-start gap-1 sm:h-9 sm:flex-row sm:items-center sm:justify-between">
        <span ref={date} className="text-xl font-semibold tabular-nums tracking-tight sm:text-2xl" />
        <span ref={note} className="rounded-full bg-mark/15 px-2.5 py-0.5 text-xs font-medium sm:text-sm transition-opacity duration-300" style={{ opacity: 0 }} />
      </div>
      <ul ref={list} className="relative mt-2" style={{ height: rows.length * ROW }}>
        {rows.map((r, i) => (
          <li key={r.id} className={cn("absolute inset-x-0 top-0 bg-card", pick === r.id && "z-10")} style={{ transform: `translateY(${order[last][i] * ROW}px)`, height: ROW }}>
            <button type="button" aria-pressed={pick === r.id} onClick={() => setPick(pick === r.id ? null : r.id)} className="grid h-full w-full grid-cols-[7.625rem_minmax(0,1fr)_3.75rem] items-center gap-2 text-left text-sm sm:grid-cols-[150px_minmax(0,1fr)_84px]">
              <span className={cn("truncate", (pick === r.id || r.all) && "font-semibold")}>{r.name}</span>
              <span aria-hidden className="h-5 overflow-hidden rounded bg-bg-2"><span data-bar className={cn("block h-full origin-left rounded", pick === r.id ? "bg-mark" : r.all ? "bg-brand" : "bg-d1")} style={{ transform: `scaleX(${r.v[last] / won.v[last]})` }} /></span>
              <span data-sum className="text-right font-medium tabular-nums">{rupees(r.v[last])}</span>
            </button>
          </li>
        ))}
      </ul>
      {fresh ? <button type="button" onClick={() => { setBegun(true); film.play(); }} className="btn-brand mt-2 !min-h-11 w-full"><Play className="h-4 w-4" />{mine ? `Follow ${mine.name} through ten years` : "Play ten years"}</button>
        : <PlayBar film={film} from={weeks[0].slice(0, 4)} to={weeks[last].slice(0, 4)} label="Year" className="mt-2" />}
      <p aria-live="polite" className="mt-1 min-h-[2.5rem] text-sm leading-snug t-mid">
        {end ? <>{verdict} <Link href={indexHref((mine ?? won).id)} className="font-medium text-fg underline underline-offset-4">Open {(mine ?? won).name}</Link></> : pick ? `You picked ${mine!.name}.` : fresh ? "Which one do you think did best? Tap it, then press play." : "Tap a sector to follow it."}
      </p>
    </div>
  );
}
