"use client";

// Everything the app has learnt about this person, in the open: what it leans to, which tool each
// part of the day belongs to, and a way to put any of it right or switch it off.
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarDays, Moon, Sun, Sunrise, type LucideIcon } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { forgetLearnt, learn, useLearnt } from "@/components/learner/store";
import { DEALT, Mix } from "@/components/today/Mix";
import { Panel } from "@/components/ui/Panel";
import { rupees } from "@/lib/calc/say";
import { FEATURES, type FeatureId } from "@/lib/journeys";
import { habitsOf, liking, type Learnt as Known, type Moment } from "@/lib/learner";
import { cn } from "@/lib/utils";

const DAY: { icon: LucideIcon; name: string; when: string }[] = [
  { icon: Sunrise, name: "Morning", when: "before 9:15" }, { icon: Sun, name: "Market hours", when: "9:15 to 3:30" }, { icon: Moon, name: "After the close", when: "from 3:30" }, { icon: CalendarDays, name: "Weekend", when: "all day" },
];
const FEW = 6;

export function Learnt() {
  const l = useLearnt(), [all, setAll] = useState(false);
  if (!l) return <div className="h-[560px] rounded-lg shimmer" />;
  const now = Date.now(), habits = new Map(habitsOf(l, now, ["you", "today", "stock"]).map((h) => [h.moment, h.id]));
  // What someone has said themselves stays at the top, where they can take it back.
  const tools = [...DEALT].sort((a, b) => Math.abs(l.say[b] ?? 0) - Math.abs(l.say[a] ?? 0) || liking(l, b, now) - liking(l, a, now));
  return (
    <div id="learnt" className="scroll-mt-16 space-y-4">
      <section className="card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4"><h2 className="t-h3">What it has learnt</h2><Switch on={l.on} set={(on) => learn((x) => ({ ...x, on }))} /></div>
        <p className="mt-1 max-w-xl text-sm t-mid">From the cards you answer and the pages you open. The next cards, your desk and the steps at the end of each page follow it.</p>
        <Mix title={l.on ? "Of your next hundred cards" : undefined} className="mt-4 max-w-xl" />
      </section>
      <div className={cn("grid items-start gap-4 md:grid-cols-2", !l.on && "hidden")}>
        <Panel title="Your day" lead="The tool each part of it belongs to.">
          <ul className="divide-y divide-hairline">
            {DAY.map((d, i) => {
              const id = habits.get(i as Moment);
              return (
                <li key={d.name} className="flex min-h-14 items-center gap-3 py-2">
                  <d.icon aria-hidden className={cn("h-5 w-5 shrink-0", id ? "text-mark" : "t-muted")} />
                  <span className="min-w-0 flex-1 text-sm"><span className="block font-medium">{d.name}</span><span className="block text-xs t-muted">{d.when}</span></span>
                  {id ? <Link href={FEATURES.find((f) => f.id === id)!.href} className="group inline-flex min-h-10 items-center gap-1.5 text-sm font-medium">{LOOKS[id].name}<ArrowRight className="h-4 w-4 t-muted transition-transform group-hover:translate-x-0.5" /></Link> : <span className="text-sm t-muted">Not known yet</span>}
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Put it right" lead="Your word counts for more than anything it has counted.">
          <ul className="divide-y divide-hairline">{(all ? tools : tools.slice(0, FEW)).map((id) => <Say key={id} id={id} l={l} />)}</ul>
          <button type="button" onClick={() => setAll(!all)} className="mt-2 min-h-10 text-sm font-medium underline underline-offset-4">{all ? "Show fewer" : `All ${tools.length} topics`}</button>
        </Panel>
      </div>
      <p className="text-xs leading-relaxed t-muted">
        {l.eye.of > 0 && <>You have come close on {l.eye.right} of {l.eye.of} guesses. </>}
        {l.monthly && <>Calculators and funds start at the {rupees(l.monthly)} a month you last typed. </>}
        All of this stays on this device. None of it is sent to us. <button type="button" onClick={() => { if (window.confirm("Clear what the cards have learnt? Your watchlist, portfolio and Made for you stay.")) forgetLearnt(); }} className="underline underline-offset-2 hover:text-fg">Clear it and start over</button>
      </p>
    </div>
  );
}

function Say({ id, l }: { id: FeatureId; l: Known }) {
  const look = LOOKS[id], said = l.say[id] ?? 0;
  const set = (v: -1 | 0 | 1) => learn((x) => { const say = { ...x.say }; if (v) say[id] = v; else delete say[id]; return { ...x, say }; });
  return (
    <li className="flex min-h-14 items-center gap-3 py-2">
      <span aria-hidden className="icon-tile !h-8 !w-8" style={{ ["--tint" as string]: `var(${look.tint})` }}><look.icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{look.name}</span>
      <span role="group" aria-label={look.name} className="seg shrink-0">{([[-1, "None"], [0, "Learn"], [1, "More"]] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={said === v} onClick={() => set(v)}>{label}</button>)}</span>
    </li>
  );
}

function Switch({ on, set }: { on: boolean; set: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex min-h-10 items-center gap-2.5 text-sm font-medium">
      {on ? "Learning" : "Off"}
      <span aria-hidden className={cn("relative h-6 w-10 rounded-full transition-colors", on ? "bg-mark" : "bg-border-strong")}><span className={cn("absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform", on && "translate-x-4")} /></span>
    </button>
  );
}
