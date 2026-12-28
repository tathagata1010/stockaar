"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Banknote, ChartPie, PiggyBank, Receipt, Search, Sprout, TrendingUp, type LucideIcon } from "lucide-react";
import { DotStage, Tags } from "@/components/anim/DotStage";
import { forgetSums, readSums, type Sum } from "@/components/calculators/store";
import { sipFutureValue } from "@/lib/calculators";
import { emi } from "@/lib/calc/sums";
import { money } from "@/lib/calc/say";
import { asGroups, shareOut, type Ink } from "@/lib/dots";
import type { GroupId } from "@/lib/calc/types";
import { cn } from "@/lib/utils";

export type CalcCard = { id: string; name: string; asks: string; group: GroupId; href: string; words: string };
type Group = { id: GroupId; name: string; does: string; tint: string };
const ICON: Record<GroupId, LucideIcon> = { grow: Sprout, save: PiggyBank, borrow: Banknote, tax: Receipt, plan: ChartPie, shares: TrendingUp };

/** The opener: one person's money, seen four ways by the same hundred dots. */
const sip = (y: number) => sipFutureValue({ monthly: 10_000, annualRatePct: 12, years: y }), LOAN = 5_000_000, back = emi(LOAN, 8.5, 240) * 240;
const SCENES: { id: string; ask: string; says: string; href: string; parts: { value: number; label: string; ink: Ink }[] }[] = [
  { id: "ten", ask: "₹10,000 a month, 10 years", says: `At an assumed 12% a year it becomes ${money(sip(10).value)}. About half is still your own money.`, href: "/tools/sip-calculator", parts: [{ value: sip(10).invested, label: "You put in", ink: "d1" }, { value: sip(10).gain, label: "Growth", ink: "d2" }] },
  { id: "twentyfive", ask: "The same for 25 years", says: `Now it is ${money(sip(25).value)}, and nearly all of it is growth. Time did that, not a larger amount.`, href: "/tools/sip-calculator#years=25", parts: [{ value: sip(25).invested, label: "You put in", ink: "d1" }, { value: sip(25).gain, label: "Growth", ink: "d2" }] },
  { id: "loan", ask: "A ₹50 lakh home loan", says: `Over 20 years at 8.5% you pay back ${money(back)}. More than half of it is interest.`, href: "/calculators/emi", parts: [{ value: LOAN, label: "The loan", ink: "d1" }, { value: back - LOAN, label: "Interest", ink: "d3" }] },
  { id: "pay", ask: "A month's pay", says: "Half for needs, a third for wants and a fifth to save is a common way to divide it. What is yours?", href: "/calculators/budget", parts: [{ value: 50, label: "Needs", ink: "d1" }, { value: 30, label: "Wants", ink: "d4" }, { value: 20, label: "Savings", ink: "d2" }] },
];

export function CalcHub({ cards, groups }: { cards: CalcCard[]; groups: Group[] }) {
  const [at, setAt] = useState(0), [mine, setMine] = useState(false), [q, setQ] = useState(""), [tab, setTab] = useState<GroupId>("grow"), [sums, setSums] = useState<Sum[]>([]);
  useEffect(() => { setSums(readSums()); const g = window.location.hash.slice(1) as GroupId; if (groups.some((x) => x.id === g)) setTab(g); }, [groups]);
  // It shows itself once, and then waits to be asked.
  useEffect(() => { if (mine || at >= SCENES.length - 1) return; const t = setTimeout(() => setAt(at + 1), 5_200); return () => clearTimeout(t); }, [at, mine]);
  const scene = SCENES[at], counts = shareOut(scene.parts.map((p) => p.value));
  const build = useCallback((w: number, h: number) => asGroups(scene.parts.map((p, i) => ({ n: counts[i], big: scene.id === "pay" ? `${p.value}%` : money(p.value), small: p.label, ink: p.ink })), w, h), [scene]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean), found = useMemo(() => (words.length ? cards.filter((c) => words.every((w) => c.words.includes(w))) : null), [q, cards]); // eslint-disable-line react-hooks/exhaustive-deps
  const known = sums.flatMap((s) => { const c = cards.find((x) => x.id === s.id); return c ? [{ ...s, c }] : []; }).slice(0, 6), list = found ?? cards.filter((c) => c.group === tab), group = groups.find((g) => g.id === tab)!;
  return (
    <>
      <section className="card overflow-hidden p-4 sm:p-5">
        <div className="grid gap-x-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
          <div>
            <div role="group" aria-label="Examples" className="flex flex-wrap gap-2">{SCENES.map((s, i) => <button key={s.id} type="button" className="pill" aria-pressed={i === at} onClick={() => { setMine(true); setAt(i); }}>{s.ask}</button>)}</div>
            <p key={scene.id} aria-live="polite" className="arrive mt-4 min-h-[5.25rem] text-lg leading-relaxed">{scene.says}</p>
            <Link href={scene.href} className="btn-brand mt-3">Try your own numbers <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <DotStage scene={scene.id} place={(w, h) => build(w, h).looks} alive={!mine} className="mt-4 h-[230px] lg:mt-0 lg:h-[270px]">{({ w, h }) => <Tags tags={build(w, h).tags} id={scene.id} />}</DotStage>
        </div>
      </section>
      {known.length > 0 && !found && (
        <section className="mt-6">
          <div className="flex items-center justify-between"><h2 className="t-h3">Where you left off</h2><button type="button" className="min-h-10 text-sm t-muted underline underline-offset-4" onClick={() => { forgetSums(); setSums([]); }}>Clear</button></div>
          <ul className="swipe mt-1 grid gap-3 sm:grid-cols-3">{known.slice(0, 3).map((s) => <li key={s.id}><Link href={`${s.c.href}${s.q ? `#${s.q}` : ""}`} className="card block h-full p-4"><span className="block text-xs t-muted">{s.c.name}</span><span className="mt-1 block text-sm font-medium leading-snug">{s.says}</span></Link></li>)}</ul>
        </section>
      )}
      <label className="relative mt-6 block max-w-xl">
        <span className="sr-only">Find a calculator</span>
        <Search aria-hidden className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 t-muted" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What do you want to work out?" className="h-12 w-full rounded-md border border-border bg-card pl-10 pr-3 outline-none focus:border-brand" />
      </label>
      {!found && <div role="group" aria-label="Kinds of calculator" className="mt-4 flex flex-wrap gap-2">{groups.map((g) => { const Icon = ICON[g.id]; return <button key={g.id} type="button" className="pill" aria-pressed={g.id === tab} onClick={() => { setTab(g.id); history.replaceState(history.state, "", `#${g.id}`); }}><Icon className="mr-1.5 h-4 w-4" />{g.name}</button>; })}</div>}
      <p className="mt-3 text-sm t-muted">{found ? (found.length ? `${found.length} found` : "Nothing with those words. Try “loan”, “tax” or “retire”.") : group.does}</p>
      <ul key={found ? "found" : tab} className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c, i) => { const Icon = ICON[c.group]; return (
          <li key={c.id} className="tile-in" style={{ ["--i" as string]: Math.min(i, 9) / 2 }}>
            <Link href={c.href} prefetch={false} style={{ ["--tint" as string]: `var(${groups.find((g) => g.id === c.group)!.tint})` }} className="card group flex h-full items-center gap-3 p-3.5">
              <span aria-hidden className="icon-tile shrink-0"><Icon className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{c.name}</span><span className={cn("block text-sm leading-snug t-mid")}>{c.asks}</span></span>
              <ArrowRight aria-hidden className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ); })}
      </ul>
    </>
  );
}
