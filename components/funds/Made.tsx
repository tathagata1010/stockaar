"use client";

// What a monthly SIP, or one amount, really became in this fund. The hundred dots are first the
// money put in and what it earned; asked about one amount, the same dots line up as its price.
import { useCallback, useEffect, useRef, useState } from "react";
import { DotStage, Tags } from "@/components/anim/DotStage";
import { Roll } from "@/components/anim/Roll";
import { Entry } from "@/components/calculators/Entry";
import { learn, readLearnt } from "@/components/learner/store";
import type { Field } from "@/lib/calc/types";
import { money, rupees } from "@/lib/calc/say";
import { asGroups, asLine, shareOut, spread, type Picture } from "@/lib/dots";
import type { Made as MadeRow, Span } from "@/lib/funds/view";
import { cn } from "@/lib/utils";

type Rows = { sip: Partial<Record<Span, MadeRow>>; once: Partial<Record<Span, MadeRow & { path: number[]; from: string }>> };
const MONTHLY: Field & { min: number; max: number } = { id: "m", label: "Each month (₹)", kind: "money", start: 10_000, min: 500, max: 200_000, step: 500 };
const ONCE: Field = { id: "o", label: "One amount (₹)", kind: "money", start: 100_000, min: 1_000, max: 10_000_000, step: 1_000 };
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

export function Made({ rows, name, kind }: { rows: Rows; name: string; /** "large cap funds" */ kind: string | null }) {
  const spans = ([10, 5, 3, 1] as Span[]).filter((s) => rows.sip[s] || rows.once[s]), [mode, setMode] = useState<"sip" | "once">(spans.some((s) => rows.sip[s]) ? "sip" : "once"), [span, setSpan] = useState<Span>(spans.includes(5) ? 5 : spans[0]), [amount, setAmount] = useState({ sip: "10000", once: "100000" });
  // The monthly amount someone last typed, here or in a calculator, is where every fund starts.
  const typed = useRef(false);
  useEffect(() => { const l = readLearnt(); if (l.on && l.monthly && l.monthly >= MONTHLY.min && l.monthly <= MONTHLY.max) setAmount((a) => ({ ...a, sip: String(l.monthly) })); }, []);
  useEffect(() => {
    const m = Number(amount.sip);
    if (!typed.current || !(m > 0)) return;
    const t = setTimeout(() => learn((l) => (l.on && l.monthly !== m ? { ...l, monthly: m } : l)), 500);
    return () => clearTimeout(t);
  }, [amount.sip]);
  const sip = mode === "sip", r = sip ? rows.sip[span] : rows.once[span], a = Math.max(0, Number(amount[mode]) || 0);
  const put = (r?.put ?? 0) * a, worth = (r?.fund ?? 0) * a, gain = worth - put, path = !sip ? rows.once[span]?.path : undefined, from = rows.once[span]?.from;
  const counts = shareOut(gain >= 0 ? [put, gain] : [worth, -gain]);
  const build = useCallback((w: number, h: number): Picture => {
    if (path) {
      const line = path.length >= 100 ? spread(path, 100) : Array.from({ length: 100 }, (_, i) => { const t = (i / 99) * (path.length - 1), k = Math.floor(t); return path[k] + ((path[k + 1] ?? path[k]) - path[k]) * (t - k); });
      return asLine(line, w, h, [], `${money(put)} put in, ${from ? day(from) : ""}`);
    }
    return asGroups(gain >= 0 ? [{ n: counts[0], big: money(put), small: "You put in", ink: "d1" }, { n: counts[1], big: money(gain), small: "It earned", ink: "d2" }] : [{ n: counts[0], big: money(worth), small: "Still there", ink: "d1" }, { n: counts[1], big: money(-gain), small: "Lost", ink: "down" }], w, h);
  }, [path, put, gain, counts.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!spans.length) return <p className="card p-5 text-sm t-mid">This fund is under a year old, so there is nothing to look back on yet.</p>;
  const beside = r ? [{ label: name, v: worth, own: true }, ...(r.nifty !== null ? [{ label: "A Nifty 50 index fund", v: r.nifty * a }] : []), ...(r.kind !== null && kind ? [{ label: `The middle one of ${kind}`, v: r.kind * a }] : [])] : [], top = Math.max(put, ...beside.map((b) => b.v), 1);
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="How the money goes in" className="seg"><button type="button" aria-pressed={sip} disabled={!Object.keys(rows.sip).length} onClick={() => setMode("sip")} className="disabled:opacity-40">Every month</button><button type="button" aria-pressed={!sip} onClick={() => setMode("once")}>Once</button></div>
        <div role="group" aria-label="Over" className="flex gap-1.5">{[...spans].reverse().map((s) => <button key={s} type="button" className="pill !min-h-9" aria-pressed={s === span} onClick={() => setSpan(s)}>{s === 1 ? "1 year" : `${s} years`}</button>)}</div>
      </div>
      {r ? (
        <div className="mt-3 grid grid-cols-1 gap-x-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
          <div>
            <p aria-live="polite" className="text-lg leading-relaxed">{sip ? <>{rupees(a)} a month for {span === 1 ? "a year" : `${span} years`}, {rupees(put)} in all, is worth</> : <>{rupees(a)} put in {span === 1 ? "a year" : `${span} years`} ago is worth</>} <Roll value={worth} text={rupees(worth)} className="whitespace-nowrap font-semibold tabular-nums" /> now.</p>
            <DotStage scene={`${mode}${span}${counts.join()}`} place={(w, h) => build(w, h).looks} pace={sip ? "swarm" : "sweep"} className="mt-1 h-[210px] sm:h-[240px]">{({ w, h }) => { const p = build(w, h); return <Tags tags={p.tags} rule={p.rule} id={`${mode}${gain >= 0}`} />; }}</DotStage>
          </div>
          <div>
            <Entry key={mode} f={sip ? MONTHLY : ONCE} value={amount[mode]} set={(v) => { typed.current = true; setAmount({ ...amount, [mode]: v }); }} />
            <ul className="mt-4 space-y-3">{beside.map((b, i) => (
              <li key={b.label} className="text-sm"><p className="flex justify-between gap-3"><span className={cn("min-w-0", b.own ? "font-semibold" : "t-mid")}>{b.label}</span><span className="shrink-0 font-semibold tabular-nums">{money(b.v)}</span></p>
                <span aria-hidden className="relative mt-1 block h-2.5 rounded-full bg-bg-2"><span className={cn("block h-full rounded-full transition-[width] duration-500", b.own ? "bg-mark" : "bg-d1", i > 1 && "opacity-60")} style={{ width: `${(b.v / top) * 100}%` }} /><span className="absolute -inset-y-0.5 w-0.5 bg-fg" style={{ left: `${(put / top) * 100}%` }} /></span></li>
            ))}</ul>
            <p className="mt-2 flex items-center gap-1.5 t-caption"><span aria-hidden className="h-3 w-0.5 bg-fg" /> What was put in: {money(put)}</p>
          </div>
        </div>
      ) : <p className="mt-4 text-sm t-mid">Its prices do not go back that far.</p>}
      <p className="mt-3 max-w-3xl t-caption">From real month-end prices, direct plan where there is one, before tax. The past does not say what comes next.</p>
    </section>
  );
}
