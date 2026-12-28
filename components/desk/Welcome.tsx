"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { LOOKS } from "@/components/desk/looks";
import { useDesk } from "@/components/desk/useDesk";
import { useLearntOnce } from "@/components/learner/store";
import { marketDay } from "@/lib/constants";
import { FEATURES, type FeatureId } from "@/lib/journeys";
import { habitsOf, momentOf } from "@/lib/learner";
import { favourites, readUsage } from "@/lib/usage";

const span = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);

/** The top of the home page for someone who has been here before. globals.css hides it from everyone else. */
export function Welcome() {
  const desk = useDesk(true), [now, setNow] = useState<number | null>(null), learnt = useLearntOnce();
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const day = now === null ? null : marketDay(now), hour = now === null ? 9 : (now / 3_600_000 + 5.5) % 24;
  const says = now === null ? "Welcome back" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const status = !day ? "" : day.open ? `The market closes in ${span(day.minutes)}.` : day.minutes < 90 ? `The market opens in ${span(day.minutes)}.` : `The market opens ${day.opens}.`;
  // What they usually open at this time of day, with what it says now.
  const habit = learnt?.on && now !== null ? habitsOf(learnt, now, ["you", "today", "stock"]).find((h) => h.moment === momentOf(now))?.id : undefined, mine = habit && desk?.[habit] ? { ...desk[habit], name: LOOKS[habit].name, href: FEATURES.find((f) => f.id === habit)!.href } : null;
  return (
    <div className="for-known flex items-end justify-between gap-4 max-w-xl">
      <div className="min-w-0">
        <p role="heading" aria-level={1} className="t-display max-sm:!text-[1.75rem]">{says}</p>
        <p className="mt-1.5 min-h-[2.75rem] text-sm t-mid sm:text-[15px]">{status} {mine ? <><Link href={mine.href} className="font-medium text-fg underline underline-offset-4">{mine.name}</Link>: {mine.says}</> : desk?.market?.says}</p>
      </div>
      <SkyArc at={day?.open ? day.at : null} early={!!day && !day.open && hour < 9.25 && hour > 5 && day.minutes < 300} />
    </div>
  );
}

/** The trading day as an arc: the sun rises at 9:15 and sets at 3:30. Outside those hours the moon is up. */
function SkyArc({ at, early }: { at: number | null; early: boolean }) {
  const on = at !== null || early, p = at ?? 0, a = Math.PI * (1 - p), x = 80 + 66 * Math.cos(a), y = 64 - 52 * Math.sin(a);
  return (
    <svg aria-hidden viewBox="0 0 160 82" className="w-[116px] shrink-0 sm:w-[150px]">
      <path d="M14 64A66 52 0 0 1 146 64" fill="none" strokeWidth={2} strokeDasharray="1.5 6" strokeLinecap="round" className="stroke-border-strong" />
      {at !== null && <path d="M14 64A66 52 0 0 1 146 64" fill="none" strokeWidth={2.5} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 1`} className="arc-in stroke-mark" />}
      <line x1={4} x2={156} y1={64} y2={64} strokeWidth={1.5} strokeLinecap="round" className="stroke-border-strong" />
      {on ? <circle cx={x} cy={y} r={9} strokeWidth={4} className="fill-mark stroke-bg" /> : <path d="M88 24a13 13 0 1 1-13-17 10.500 10.500 0 0 0 13 17Z" className="fill-text-muted" />}
      <text x={14} y={78} textAnchor="middle" fontSize={10} className="fill-text-muted">9:15</text>
      <text x={146} y={78} textAnchor="middle" fontSize={10} className="fill-text-muted">3:30</text>
    </svg>
  );
}

/** The tool someone uses most, one tap away, with what it says today. */
export function MyTool({ className }: { className?: string }) {
  const desk = useDesk(true), [id, setId] = useState<FeatureId | null>(null);
  useEffect(() => setId(favourites(readUsage())[0] ?? null), []);
  if (!id || !desk?.[id]) return <div className={`for-known h-[74px] rounded-lg ${desk === null ? "" : "shimmer"} ${className ?? ""}`} />;
  const look = LOOKS[id], feature = FEATURES.find((f) => f.id === id)!;
  return (
    <Link href={feature.href} style={{ ["--tint" as string]: `var(${look.tint})` }} className={`for-known card group flex max-w-xl items-center gap-3 p-4 ${className ?? ""}`}>
      <span aria-hidden className="icon-tile"><look.icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{look.name}<span className="ml-2 text-sm font-normal t-muted">your most used</span></span><span className="block truncate text-sm t-mid">{desk[id]!.says}</span></span>
      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
