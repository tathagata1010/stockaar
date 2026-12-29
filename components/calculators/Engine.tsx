"use client";

// The one screen every calculator is shown on. A hundred dots stand for every ₹100, and fly from
// one side to the other as the sliders move, so the answer is seen before it is read.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pin, PinOff, RotateCcw } from "lucide-react";
import { DotStage, Tags } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { Entry } from "@/components/calculators/Entry";
import { keepSum } from "@/components/calculators/store";
import { learn, readLearnt } from "@/components/learner/store";
import { ShareLink } from "@/components/ShareLink";
import { answer, fromQuery, given, startOf, toQuery } from "@/lib/calc/run";
import { money, pct, rupees, span } from "@/lib/calc/say";
import type { Answer, Calc, Unit, Values } from "@/lib/calc/types";
import { asGroups, shareOut, type Ink } from "@/lib/dots";
import { cn } from "@/lib/utils";

const figure = (v: number, unit: Unit) => (unit === "money" ? rupees(v) : unit === "percent" ? pct(v, 2) : unit === "months" ? span(v) : unit === "years" ? span(v * 12) : v.toLocaleString("en-IN", { maximumFractionDigits: 2 }));
const FILL: Record<Ink, string> = { d1: "bg-d1", d2: "bg-d2", d3: "bg-d3", d4: "bg-d4", mark: "bg-mark", soft: "bg-border-strong", up: "bg-accent", down: "bg-danger", warn: "bg-warning", fg: "bg-fg" };

export function Engine({ calc, how }: { calc: Calc; how: ReactNode }) {
  const [v, setV] = useState<Values>(() => startOf(calc)), [held, setHeld] = useState<{ v: Values; value: number; label: string } | null>(null), [last, setLast] = useState<Answer | null>(null);
  const [away, setAway] = useState(false), head = useRef<HTMLDivElement>(null), touched = useRef(false);
  const r = useMemo(() => answer(calc, v), [calc, v]), wrong = "error" in r ? r.error : null, now = "error" in r ? last : r;
  if (!("error" in r) && last !== r) setLast(r);

  // An address someone was sent opens their sum.
  useEffect(() => {
    const open = () => { const q = window.location.hash.slice(1) || window.location.search.slice(1); if (q.includes("=")) setV(fromQuery(calc, new URLSearchParams(q))); };
    // The monthly amount someone uses elsewhere is where this one starts.
    const l = readLearnt(), f = calc.fields.find((x) => x.id === "monthly");
    if (l.on && l.monthly && f && "min" in f && l.monthly >= f.min && l.monthly <= f.max) setV((x) => ({ ...x, monthly: String(l.monthly) }));
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [calc]);
  useEffect(() => {
    if (!touched.current) return;
    const t = setTimeout(() => {
      const q = toQuery(calc, v);
      const at = window.location.pathname;
      // A sum somebody sent keeps its figures where a chat can see them (calculators/[id]/sum).
      history.replaceState(history.state, "", !q ? at : at.endsWith("/sum") ? `?${q}` : `#${q}`);
      if (!("error" in r)) keepSum({ id: calc.id, q, says: r.says, at: Date.now() });
      const m = Number(v.monthly);
      if (!("error" in r) && m > 0) learn((l) => (l.on && l.monthly !== m ? { ...l, monthly: m } : l));
    }, 400);
    return () => clearTimeout(t);
  }, [calc, v, r]);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-56px 0px 0px" });
    if (head.current) look.observe(head.current);
    return () => look.disconnect();
  }, []);

  const change = (to: Values) => { touched.current = true; setV(to); };
  const changed = toQuery(calc, v) !== "", g = given(calc, v);
  if (!now) return null;
  const { main } = now, diff = held ? main.value - held.value : 0, better = main.less ? diff < 0 : diff > 0;
  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-rows-[auto_1fr]">
        <section aria-live="polite" className="card min-w-0 p-4 sm:p-5 lg:col-start-2">
          <div ref={head} className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <p><span className="block text-sm t-mid">{main.label}</span> <Roll value={main.value} text={figure(main.value, main.unit)} className="block text-3xl font-semibold tabular-nums sm:text-4xl" /></p>
            {held && <p className="arrive text-sm"><span className="block t-muted">You held{held.label === main.label ? "" : `: ${held.label.toLowerCase()}`} {figure(held.value, main.unit)}</span>{held.label === main.label && <span className={cn("font-medium", Math.abs(diff) < 0.005 ? "t-mid" : better ? "text-accent" : "text-danger")}>{Math.abs(diff) < 0.005 ? "No change yet" : `${figure(Math.abs(diff), main.unit)} ${diff > 0 ? "more" : "less"} now`}</span>}</p>}
          </div>
          <p className={cn("mt-1.5 text-sm", wrong ? "text-danger" : "t-mid")}>{wrong ?? now.says}</p>
          {now.parts && <Hundred parts={now.parts} of={now.of ?? "Every ₹100"} faint={!!wrong} />}
        </section>
        <section className="card min-w-0 self-start p-4 sm:p-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {/* On a phone the answer stays in sight while the sliders move. */}
          <div aria-hidden className={cn("sticky top-14 z-10 -mx-4 -mt-4 mb-3 flex items-baseline justify-between gap-3 border-b border-hairline bg-card px-4 py-2.5 sm:hidden", !away && "hidden")}><span className="text-sm t-mid">{main.label}</span><span className="text-lg font-semibold tabular-nums">{figure(main.value, main.unit)}</span></div>
          {calc.starts && <div role="group" aria-label="Start from" className="mb-4 flex flex-wrap gap-2">{calc.starts.map((s) => { const set = { ...v, ...Object.fromEntries(Object.entries(s.set).map(([k, x]) => [k, String(x)])) }; return <button key={s.name} type="button" className="pill" aria-pressed={Object.entries(s.set).every(([k, x]) => v[k] === String(x))} onClick={() => change(set)}>{s.name}</button>; })}</div>}
          <div className="space-y-4">{calc.fields.filter((f) => !f.when || f.when(g)).map((f) => <Entry key={f.id} f={f} value={v[f.id]} set={(x) => change({ ...v, [f.id]: x })} />)}</div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline pt-4">
            <button type="button" className="btn-ghost" aria-pressed={!!held} title="Keep this answer, change something, and see the difference" onClick={() => setHeld(held ? null : { v, value: main.value, label: main.label })}>{held ? <><PinOff className="h-4 w-4" /> Let go</> : <><Pin className="h-4 w-4" /> Hold and compare</>}</button>
            <ShareLink title={now.says} of={changed ? `/calculators/${calc.id}/sum?${toQuery(calc, v)}` : calc.href ?? `/calculators/${calc.id}`} />
            {changed && <button type="button" className="btn-ghost" onClick={() => change(startOf(calc))}><RotateCcw className="h-4 w-4" /> Start again</button>}
          </div>
        </section>
        <section className={cn("card min-w-0 p-4 sm:px-5 lg:col-start-2", wrong && "opacity-50")}>
          <dl>{now.lines.map((l) => <div key={l.label} className={cn("flex items-baseline justify-between gap-4 border-b border-hairline py-2.5 last:border-0", l.strong ? "font-semibold" : "text-sm")}><dt className={l.strong ? "" : "t-mid"}>{l.label}</dt> <dd className="text-right tabular-nums">{l.value}</dd></div>)}</dl>
          {now.also && <p className="mt-2 rounded-md bg-bg-2 px-3 py-2.5 text-sm leading-relaxed">{now.also}</p>}
        </section>
      </div>
      <Below years={now.years} how={how} />
    </div>
  );
}

function Hundred({ parts, of, faint }: { parts: NonNullable<Answer["parts"]>; of: string; faint: boolean }) {
  const counts = shareOut(parts.map((p) => p.value)), scene = counts.join("-");
  const build = useCallback((w: number, h: number) => asGroups(parts.map((p, i) => ({ n: counts[i], big: money(p.value), small: p.label, ink: p.ink })), w, h), [parts, scene]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!counts.some(Boolean)) return null;
  return (
    <div className={cn("transition-opacity", faint && "opacity-40")}>
      <DotStage scene={scene} place={(w, h) => build(w, h).looks} className="mt-2 h-[216px] sm:h-[250px]">{({ w, h }) => <Tags tags={build(w, h).tags} id="hundred" />}</DotStage>
      <p className="sr-only">{parts.map((p, i) => `${p.label}: ${counts[i]} of 100`).join("; ")}</p>
      <p aria-hidden className="text-center t-caption">{of}, a dot for each rupee</p>
    </div>
  );
}

function Below({ years, how }: { years: Answer["years"]; how: ReactNode }) {
  const [tab, setTab] = useState<"years" | "how">("years"), show = years ? tab : "how";
  return (
    <section className="mt-4">
      {years && <div role="group" aria-label="More about this answer" className="mb-3 flex gap-2">{([["years", "Year by year"], ["how", "How it works"]] as const).map(([id, label]) => <button key={id} type="button" className="pill" aria-pressed={show === id} onClick={() => setTab(id)}>{label}</button>)}</div>}
      {years && <div hidden={show !== "years"}><Years years={years} /></div>}
      <div hidden={show !== "how"}>{how}</div>
    </section>
  );
}

/** One column a year. Touch one to read it. */
function Years({ years: { a, b, inks, rows, says } }: { years: NonNullable<Answer["years"]> }) {
  const [at, setAt] = useState<number | null>(null), i = Math.min(at ?? rows.length - 1, rows.length - 1), row = rows[i], most = Math.max(...rows.map((r) => r.a + r.b), 1);
  if (!row) return null;
  const pick = (e: React.PointerEvent<HTMLDivElement>) => { const box = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(rows.length - 1, Math.floor(((e.clientX - box.left) / box.width) * rows.length)))); };
  return (
    <div className="card p-4 sm:p-5">
      {says && <p className="mb-3 text-sm">{says}</p>}
      <div aria-hidden className="flex h-40 touch-pan-y items-end gap-px sm:gap-[3px]" onPointerDown={pick} onPointerMove={pick} onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}>
        {rows.map((r, k) => (
          <span key={k} className={cn("col-in flex h-full min-w-0 flex-1 flex-col justify-end gap-px transition-opacity", at !== null && k !== i && "opacity-40")} style={{ ["--i" as string]: k / 3 }}>
            {r.b > 0 && <span className={cn("rounded-t-[3px] transition-[height] duration-300", FILL[inks[1]])} style={{ height: `${(r.b / most) * 100}%` }} />}
            <span className={cn("transition-[height] duration-300", r.b <= 0 && "rounded-t-[3px]", FILL[inks[0]])} style={{ height: `${(r.a / most) * 100}%` }} />
          </span>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-xs t-muted"><span>{rows[0].at}</span>{rows.length > 1 && <span>{rows.at(-1)!.at}</span>}</div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="font-medium">{row.at}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("h-2.5 w-2.5 rounded-[3px]", FILL[inks[0]])} />{a} <b className="font-medium tabular-nums">{money(row.a)}</b></span>
        {b && <span className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("h-2.5 w-2.5 rounded-[3px]", FILL[inks[1]])} />{b} <b className="font-medium tabular-nums">{money(row.b)}</b></span>}
      </p>
      <details className="mt-2 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-4">Every year in a table</summary>
        <div className="mt-1 max-h-80 overflow-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-left t-muted"><th className="py-1.5 font-normal"></th><th className="py-1.5 text-right font-normal">{a}</th>{b && <th className="py-1.5 pl-3 text-right font-normal">{b}</th>}</tr></thead><tbody>{rows.map((r) => <tr key={r.at} className="border-t border-hairline"><td className="py-1.5">{r.at}</td><td className="py-1.5 text-right">{rupees(r.a)}</td>{b && <td className="py-1.5 pl-3 text-right">{rupees(r.b)}</td>}</tr>)}</tbody></table></div>
      </details>
    </div>
  );
}
