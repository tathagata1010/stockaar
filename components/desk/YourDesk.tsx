"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { DeskRows } from "@/components/desk/DeskRows";
import { LOOKS } from "@/components/desk/looks";
import { lastDesk, today, useDesk } from "@/components/desk/useDesk";
import { readRecent } from "@/components/stock/SinceLastVisit";
import { forgetLearnt, readLearnt } from "@/components/learner/store";
import { change } from "@/components/you/store";
import type { DeskRow } from "@/lib/desk";
import { sinceLast, sinceWords } from "@/lib/desk-since";
import { habitsOf, momentOf } from "@/lib/learner";
import { DEEPER, FEATURES, NEXT, type FeatureId, type Step } from "@/lib/journeys";
import { deeperSoFar, favourites, forgetUsage, readUsage, timeWords, triedSoFar, USAGE_CHANGED, wentDeeper, type Usage } from "@/lib/usage";
import { cn } from "@/lib/utils";

/** Where a new visitor starts, until the desk knows them. */
const START: FeatureId[] = ["scans", "results", "concalls", "mood", "shapes"];
const TABS = 5;
const COLOURS = ["bg-d1", "bg-d2", "bg-d3", "bg-d4", "bg-border-strong"];
const stepsOf = (id: FeatureId): Step[] => (NEXT as Record<string, Step[]>)[id] ?? NEXT.dashboard;

/**
 * The tool this person uses most, opened on today's reading, with what regulars do with it
 * next and one tool that goes well with it. Built from what this browser remembers.
 */
export function YourDesk({ onlyIfKnown = false, className }: { onlyIfKnown?: boolean; className?: string }) {
  const desk = useDesk(onlyIfKnown);
  const [me, setMe] = useState<{ use: Usage; tried: FeatureId[]; deeper: string[]; /** The tool this part of the day is for. */ habit: FeatureId | null } | null>(null);
  const [picked, setPicked] = useState<FeatureId | null>(null);
  const [recent, setRecent] = useState<DeskRow[]>([]);

  useEffect(() => {
    const read = () => { const l = readLearnt(), t = Date.now(), moment = momentOf(t); setMe({ use: readUsage(), tried: triedSoFar(), deeper: deeperSoFar(), habit: (l.on && habitsOf(l, t, ["you", "today"]).find((h) => h.moment === moment)?.id) || null }); setPicked(null); };
    read();
    window.addEventListener(USAGE_CHANGED, read);
    return () => window.removeEventListener(USAGE_CHANGED, read);
  }, []);

  // The stocks someone opened are theirs, so they are read here and only their prices are asked for.
  useEffect(() => {
    const seen = readRecent().slice(0, 5);
    if (!seen.length) return;
    const rows = seen.map((r): DeskRow => ({ symbol: r.symbol, label: r.name, note: "Opened recently", href: `/stock/${encodeURIComponent(r.symbol)}` }));
    setRecent(rows);
    fetch(`/api/quotes?symbols=${seen.map((r) => encodeURIComponent(`NSE:${r.symbol}`)).join(",")}`).then((r) => (r.ok ? r.json() : null)).then((b) => {
      const moves = new Map<string, number>((b?.data ?? []).map((x: { symbol: string; changePct: number }) => [x.symbol, x.changePct]));
      setRecent(rows.map((r) => ({ ...r, move: moves.get(r.symbol!) })));
    }).catch(() => undefined);
  }, []);

  const mine = me ? favourites(me.use) : [];
  if (desk === null || (onlyIfKnown && !mine.length)) return null;
  if (!me || !desk) return <div className={cn("h-[430px] rounded-lg shimmer", className)} />;

  const known = mine.length > 0;
  const now = me.habit && known && desk[me.habit] ? me.habit : null;
  const tabs = [...new Set([...(now ? [now] : []), ...mine, ...(known ? stepsOf(mine[0]).map((s) => s.to) : []), ...START])].filter((id) => desk[id]).slice(0, TABS);
  const id = picked && tabs.includes(picked) ? picked : tabs[0];
  if (!id) return null;
  const card = desk[id]!, look = LOOKS[id], feature = FEATURES.find((f) => f.id === id)!;
  const own = id === "stock" && recent.length > 0;
  const kept = lastDesk(), rows = own ? recent : sinceLast(id, card.rows, kept), changed = rows.filter((r) => r.since).length;
  const done = DEEPER[id].filter((d) => me.deeper.includes(d.href)).length, all = DEEPER[id].length;
  // A tool not opened yet comes first: that is what the desk is for.
  const next = [...stepsOf(id)].sort((a, b) => Number(me.tried.includes(a.to)) - Number(me.tried.includes(b.to))).find((s) => desk[s.to] && s.to !== id);
  const total = mine.reduce((sum, f) => sum + me.use[f]!.s, 0);

  return (
    <section aria-labelledby="desk" className={className}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="desk" className="t-h2">{known ? "Your desk" : "Where would you like to start?"}</h2>
          <p className="mt-0.5 text-sm t-muted">{known ? "The tools you use most, on today's figures" : "Pick one. This fills with the tools you use most as you go"}</p>
        </div>
        <div className="-mx-4 flex max-w-[100vw] gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          {tabs.map((t) => { const Icon = LOOKS[t].icon; return <button key={t} type="button" aria-pressed={t === id} onClick={() => setPicked(t)} className="pill"><Icon aria-hidden className="h-3.5 w-3.5" />{LOOKS[t].name}</button>; })}
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="card flex min-w-0 flex-col p-4 sm:p-5">
          <div className="flex items-start gap-3" style={{ ["--tint" as string]: `var(${look.tint})` }}>
            <span aria-hidden className="icon-tile"><look.icon className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1"><h3 className="t-h3">{look.name}</h3><p className="text-sm t-mid">{own ? "Pick up where you left off." : card.says}</p></div>
            {known && (id === now || id === mine[0]) && <span className="chip shrink-0">{id === now ? "Yours at this time of day" : "Most used"}</span>}
          </div>
          {changed > 0 && kept?.before && <p className="mt-3 text-sm"><span className="font-semibold">{changed} {changed === 1 ? "line has" : "lines have"} changed</span> <span className="t-muted">{sinceWords(kept.before.day, today())}</span></p>}
          {rows.length > 0 && <div className={cn("flex-1", changed ? "mt-1" : "mt-3")}><DeskRows rows={rows} /></div>}
          <Link href={feature.href} className="btn-brand mt-4 self-start">Open {look.name.toLowerCase()}<ArrowRight className="h-4 w-4" /></Link>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className={cn("card flex-1 p-4 sm:p-5", onlyIfKnown && "max-sm:hidden")}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="t-h3">Get more from {look.name.toLowerCase()}</h3>
              <span className="flex items-center gap-2 text-xs t-muted"><span aria-hidden className="flex gap-1">{DEEPER[id].map((d, i) => <span key={d.href} className={cn("h-1.5 w-5 rounded-full", i < done ? "bg-mark" : "bg-bg-2")} />)}</span>{done} of {all}</span>
            </div>
            {done === all && <p className="mt-2 text-sm t-mid">You have tried all of it.{next && ` ${LOOKS[next.to].name} goes well with it.`}</p>}
            <ul className="mt-2 divide-y divide-hairline">
              {DEEPER[id].map((d) => {
                const ticked = me.deeper.includes(d.href);
                return (
                  <li key={d.label}>
                    <Link href={d.href} prefetch={false} onClick={() => wentDeeper(d.href)} className="group flex min-h-12 items-center gap-3 py-2">
                      <span aria-hidden className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", ticked ? "border-mark bg-mark text-white" : "border-border-strong")}>{ticked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-medium group-hover:underline">{d.label}{ticked && <span className="sr-only">, tried</span>}</span><span className="block text-xs t-muted">{d.why}</span></span>
                      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          {next && <NextTool step={next} says={desk[next.to]!.says} fresh={!me.tried.includes(next.to)} />}
        </div>
      </div>

      {known && total > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs t-muted">
          <span aria-hidden className="flex h-2 w-40 gap-0.5 overflow-hidden rounded-full">{mine.slice(0, 5).map((f, i) => <span key={f} className={COLOURS[i]} style={{ flexGrow: me.use[f]!.s }} />)}</span>
          {mine.slice(0, 5).map((f, i) => <span key={f} className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("h-2 w-2 rounded-full", COLOURS[i])} />{LOOKS[f].name}, {timeWords(me.use[f]!.s)}</span>)}
          <span className="sm:ml-auto">Counted on this device only. <Link href="/you#habits" className="underline underline-offset-2 hover:text-fg">Your round</Link>, or <button type="button" onClick={() => { forgetUsage(); forgetLearnt(); change((y) => ({ ...y, path: [] })); }} className="underline underline-offset-2 hover:text-fg">start over</button></span>
        </div>
      )}
    </section>
  );
}

function NextTool({ step, says, fresh }: { step: Step; says: string; fresh: boolean }) {
  const look = LOOKS[step.to], feature = FEATURES.find((f) => f.id === step.to)!;
  return (
    <Link href={feature.href} style={{ ["--tint" as string]: `var(${look.tint})` }} className="card group flex gap-3 p-4">
      <span aria-hidden className="icon-tile"><look.icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold">{look.name}{fresh && <span className="chip">Not tried yet</span>}</span>
        <span className="mt-0.5 block text-sm t-mid">{step.why}.</span>
        <span className="mt-1 block text-xs t-muted">Now: {says}</span>
      </span>
      <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
