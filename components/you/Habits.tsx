"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { useDesk } from "@/components/desk/useDesk";
import { Panel } from "@/components/ui/Panel";
import { CountBars } from "@/components/ui/Visuals";
import { FEATURES } from "@/lib/journeys";
import { doneToday, readsMost, roundOf, runOfDays } from "@/lib/you-made";
import { dayOf, type You } from "@/lib/you";
import { cn } from "@/lib/utils";

const SECTIONS: Record<string, string> = { overview: "Overview", price: "Price", outlook: "Management", financials: "Results", checks: "Checks", value: "Value", peers: "Peers", shareholding: "Owners", announcements: "News", about: "About" };
const WEEKS = 5, DAY = 86_400_000;
const spell = (s: number) => (s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

/** The way they usually go round the tools, ticked off as they go, and the days they came. */
export function Habits({ you }: { you: You }) {
  const desk = useDesk(), now = Date.now(), stops = roundOf(you.path), done = doneToday(you.path, now), next = stops.find((s) => !done.includes(s.id)), mine = stops.filter((s) => s.yours).length, left = stops.filter((s) => !done.includes(s.id)).length;
  const came = new Set(you.path.map(([d]) => d)), run = runOfDays(you.path, now), today = dayOf(now);
  // Whole weeks, Monday first, ending with this one.
  const monday = Date.parse(today) - ((new Date(today).getUTCDay() + 6) % 7) * DAY, days = Array.from({ length: WEEKS * 7 }, (_, i) => new Date(monday - (WEEKS - 1) * 7 * DAY + i * DAY).toISOString().slice(0, 10));
  const read = readsMost(you).filter((id) => SECTIONS[id]).slice(0, 5);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel
        title={left ? "Your round today" : "That is your round done"}
        lead={mine >= 2 ? "The tools you come back to, in the order you use them." : "Four stops to begin with. Tools you return to take their place."}
        aside={<span className="text-sm font-medium tabular-nums">{stops.length - left} of {stops.length}</span>}
      >
        <ol className="relative">
          {stops.map((s, i) => {
            const look = LOOKS[s.id], ticked = done.includes(s.id), on = s === next;
            return (
              <li key={s.id} className="relative">
                {i < stops.length - 1 && <span aria-hidden className={cn("absolute bottom-[-14px] left-[19px] top-[54px] w-0.5", ticked ? "bg-mark" : "bg-border")} />}
                <Link href={FEATURES.find((x) => x.id === s.id)!.href} style={{ ["--tint" as string]: `var(${look.tint})` }} className="group flex min-h-[68px] items-center gap-3">
                  <span aria-hidden className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 bg-card", ticked ? "border-mark bg-mark text-white" : on ? "border-mark text-mark" : "border-border t-mid")}>{ticked ? <Check className="h-5 w-5" strokeWidth={2.5} /> : <look.icon className="h-5 w-5" />}</span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[15px] font-semibold group-hover:underline">{look.name}{!s.yours && <span className="chip font-normal">Suggested</span>}{ticked && <span className="sr-only">, done today</span>}</span><span className="block truncate text-sm t-mid">{desk?.[s.id]?.says ?? " "}</span></span>
                  <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            );
          })}
        </ol>
        {next && <Link href={FEATURES.find((x) => x.id === next.id)!.href} className="btn-brand mt-4 !min-h-11">{left === stops.length ? "Start" : "Carry on"} with {LOOKS[next.id].name.toLowerCase()}<ArrowRight className="h-4 w-4" /></Link>}
      </Panel>
      <div className="flex flex-col gap-4">
        <Panel title={run > 1 ? `${run} weekdays in a row` : "The days you came"} lead={run > 1 ? "A weekend off does not break it." : "Two weekdays in a row starts a run."}>
          <div className="mx-auto grid max-w-[280px] grid-cols-7 gap-y-2 text-center text-xs t-muted" role="img" aria-label={`Here on ${days.filter((d) => came.has(d)).length} of the last ${days.filter((d) => d <= today).length} days`}>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
            {days.map((d, i) => <span key={d} className="flex h-6 items-center justify-center">{d <= today && <span title={d} className={cn("dot-in block rounded-full", came.has(d) ? "h-4 w-4 bg-mark" : i % 7 > 4 ? "h-1.5 w-1.5 bg-border" : "h-2 w-2 bg-border-strong", d === today && "outline outline-2 outline-offset-2 outline-fg/30")} style={{ ["--i" as string]: Math.floor(i / 3) }} />}</span>)}
          </div>
        </Panel>
        {read.length > 0 && (
          <Panel title={`You read “${SECTIONS[read[0]]}” most`} lead="Time on each part of a company's page. The figures in your list follow it.">
            <CountBars rows={read.map((id) => ({ label: SECTIONS[id], count: you.read[id] }))} format={spell} />
          </Panel>
        )}
      </div>
    </div>
  );
}
