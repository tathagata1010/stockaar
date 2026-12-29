"use client";

// Every fund, sorted and filtered in the browser over one shared file. What is chosen is in the
// address, so a list can be sent to someone or come back to.
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { FundRow, Pct, crore } from "@/components/funds/bits";
import { fits, useFunds } from "@/components/funds/store";
import { GROUPS, KIND, KINDS } from "@/lib/funds/kinds";
import type { Slim } from "@/lib/funds/slim";
import { cn } from "@/lib/utils";

const SORTS = { y5: "5 years", y3: "3 years", y1: "1 year", y10: "10 years", cost: "Lowest cost", size: "Largest" } as const;
type Sort = keyof typeof SORTS;
export type Ask = { q: string; group: string; kind: string; house: string; track: string; sort: Sort; cost: string; ahead: string; big: string };
const START: Ask = { q: "", group: "", kind: "", house: "", track: "", sort: "y5", cost: "", ahead: "", big: "" };
const YEAR: Partial<Record<Sort, 0 | 1 | 2 | 3>> = { y1: 0, y3: 1, y5: 2, y10: 3 };
const read = (q: URLSearchParams): Ask => { const a = { ...START }; for (const k of Object.keys(START) as (keyof Ask)[]) { const v = q.get(k); if (v) (a as Record<string, string>)[k] = v.slice(0, 80); } if (!(a.sort in SORTS)) a.sort = "y5"; return a; };
const figure = (f: Slim, s: Sort) => (s === "cost" ? f.cost : s === "size" ? f.size : f.y[YEAR[s]!]);

/** `fixed` holds a page to one kind or house, and hides what would undo that. */
export function Finder({ fixed = {}, first }: { fixed?: Partial<Ask>; /** The rows a page is served with, so it is not empty while the rest is on its way. */ first?: Slim[] }) {
  const [ask, setAsk] = useState<Ask>({ ...START, ...fixed }), [shown, setShown] = useState(20), all = useFunds(), ready = useRef(false);
  useEffect(() => { setAsk({ ...read(new URLSearchParams(window.location.search)), ...fixed }); ready.current = true; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ready.current) return;
    const t = setTimeout(() => { const q = new URLSearchParams(); for (const [k, v] of Object.entries(ask)) if (v && v !== START[k as keyof Ask] && !(k in fixed)) q.set(k, v); const s = q.toString(); history.replaceState(history.state, "", `${window.location.pathname}${s ? `?${s}` : ""}${window.location.hash}`); }, 250);
    return () => clearTimeout(t);
  }, [ask]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (to: Partial<Ask>) => { setAsk((a) => ({ ...a, ...to })); setShown(20); }, late = useDeferredValue(ask);
  const list = useMemo(() => {
    const words = late.q.toLowerCase().split(/\s+/).filter(Boolean), rows = (all?.funds ?? first ?? []).filter((f) => (!words.length || fits(f, words) > 0) && (!late.group || KIND[f.k].group === late.group) && (!late.kind || f.k === late.kind) && (!late.house || f.hs === late.house) && (!late.track || f.track === late.track) && (!late.cost || (f.cost !== null && f.cost <= Number(late.cost))) && (!late.ahead || (f.y[2] !== null && f.b5 !== null && f.y[2] > f.b5)) && (!late.big || (f.size ?? 0) >= Number(late.big)) && figure(f, late.sort) !== null);
    return rows.sort((a, b) => (late.sort === "cost" ? a.cost! - b.cost! || (b.size ?? 0) - (a.size ?? 0) : figure(b, late.sort)! - figure(a, late.sort)!));
  }, [all, first, late]);
  const top = Math.max(...list.slice(0, shown).map((f) => Math.abs(figure(f, late.sort) ?? 0)), 0.01), track = all?.tracks.find((t) => t[0] === ask.track)?.[1] ?? ask.track, kinds = KINDS.filter((k) => !ask.group || k.group === ask.group), houses = useMemo(() => [...new Map((all?.funds ?? []).map((f) => [f.hs, f.h])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [all]);
  const select = "h-11 min-w-0 rounded-md border border-border bg-card px-2.5 text-sm outline-none focus:border-brand", waiting = !all && !first, changed = Object.entries(ask).some(([k, v]) => v !== START[k as keyof Ask] && !(k in fixed) && k !== "sort");
  return (
    <section>
      <div className="card p-3 sm:p-4">
        <label className="relative block"><span className="sr-only">Name of the fund</span><Search aria-hidden className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 t-muted" /><input type="search" value={ask.q} onChange={(e) => set({ q: e.target.value })} placeholder="Name of the fund" className="h-11 w-full rounded-md border border-border bg-card pl-10 pr-3 text-sm outline-none focus:border-brand" /></label>
        {!fixed.kind && !fixed.track && <div role="group" aria-label="What it holds" className="mt-3 flex flex-wrap gap-1.5">{GROUPS.map((g) => <button key={g.id} type="button" className="pill" aria-pressed={ask.group === g.id} onClick={() => set({ group: ask.group === g.id ? "" : g.id, kind: "" })}>{g.id === "others" ? "Others" : g.name}</button>)}</div>}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {!fixed.kind && <select aria-label="Kind" value={ask.kind} onChange={(e) => set({ kind: e.target.value })} className={select}><option value="">Any kind</option>{kinds.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>}
          {!fixed.house && <select aria-label="Fund house" value={ask.house} onChange={(e) => set({ house: e.target.value })} className={select}><option value="">Any fund house</option>{houses.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select>}
          <select aria-label="Yearly charge" value={ask.cost} onChange={(e) => set({ cost: e.target.value })} className={select}><option value="">Any charge</option>{["0.25", "0.5", "1", "1.5"].map((v) => <option key={v} value={v}>{v}% a year or less</option>)}</select>
          <select aria-label="Size" value={ask.big} onChange={(e) => set({ big: e.target.value })} className={select}><option value="">Any size</option>{[["500", "₹500 crore or more"], ["5000", "₹5,000 crore or more"], ["25000", "₹25,000 crore or more"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button type="button" className="pill !min-h-11 max-sm:col-span-2 max-sm:justify-center" aria-pressed={!!ask.ahead} onClick={() => set({ ahead: ask.ahead ? "" : "1" })}>Ahead of its index over 5 years</button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm"><b className="font-semibold tabular-nums">{waiting ? "…" : list.length.toLocaleString("en-IN")}</b> {list.length === 1 ? "fund" : "funds"}{ask.track && <> that follow the {track} {!fixed.track && <button type="button" aria-label="Any index" onClick={() => set({ track: "" })} className="ml-1 inline-grid h-8 w-8 place-items-center rounded-full align-middle hover:bg-bg-2"><X className="h-4 w-4" /></button>}</>}{changed && <button type="button" onClick={() => setAsk({ ...START, ...fixed, sort: ask.sort })} className="ml-3 min-h-10 underline underline-offset-4">Clear</button>}</p>
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0"><div role="group" aria-label="Sort by" className="seg">{(Object.keys(SORTS) as Sort[]).map((s) => <button key={s} type="button" aria-pressed={ask.sort === s} onClick={() => set({ sort: s })} className="whitespace-nowrap">{SORTS[s]}</button>)}</div></div>
      </div>
      {waiting ? <div className="card mt-3 h-[640px] animate-pulse" /> : list.length ? (
        <>
          <ul className={cn("card mt-3 divide-y divide-hairline px-3 transition-opacity", late !== ask && "opacity-60")}>{list.slice(0, shown).map((f) => { const v = figure(f, late.sort); return <li key={f.id}><FundRow f={f} bar={v} top={top} note={late.sort === "cost" ? `${f.regular !== null ? `Regular plan ${f.regular.toFixed(2)}%. ` : ""}${crore(f.size)}` : `${fixed.kind ? "" : `${KIND[f.k].name}, `}charges ${f.cost?.toFixed(2) ?? "–"}%${late.sort === "y5" && f.b5 !== null && v !== null ? `, its index ${f.b5.toFixed(1)}%` : ""}`} lead={late.sort === "cost" ? `${v!.toFixed(2)}%` : late.sort === "size" ? <span className="text-xs">{crore(v)}</span> : <Pct v={v} />} /></li>; })}</ul>
          {list.length > shown && <button type="button" onClick={() => setShown(shown + 30)} className="btn-ghost mt-3">Show more ({(list.length - shown).toLocaleString("en-IN")} left)</button>}
        </>
      ) : <div className="card mt-3 p-6 text-center text-sm"><p className="font-medium">No fund fits all of that.</p><p className="mt-1 t-mid">Allow a higher charge or a smaller fund, or <button type="button" className="underline underline-offset-4" onClick={() => setAsk({ ...START, ...fixed })}>start again</button>.</p></div>}
      <p className="mt-2 t-caption">{late.sort === "cost" ? "Percent a year, direct plan." : late.sort === "size" ? "Money in the fund, all plans together." : `${late.sort === "y1" ? "Change over one year" : "Percent a year"}, direct plan. Funds without that many years are left out.`} <Link href="/funds#know" className="underline underline-offset-4">Good to know</Link></p>
    </section>
  );
}
