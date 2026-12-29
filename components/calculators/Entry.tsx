"use client";

import { Plus, X } from "lucide-react";
import { outOf } from "@/lib/calc/run";
import { money, span } from "@/lib/calc/say";
import type { Field } from "@/lib/calc/types";
import { cn } from "@/lib/utils";

type Amount = Extract<Field, { min: number }>;
/** Money covers thousands to crores, so its slider moves in small steps on the left and large ones on the right. */
const BEND = 2.6;
const place = (f: Amount, v: number) => { const t = Math.max(0, Math.min(1, (v - f.min) / (f.max - f.min || 1))); return f.kind === "money" ? t ** (1 / BEND) : t; };
function at(f: Amount, t: number): number {
  const raw = f.min + (f.max - f.min) * (f.kind === "money" ? t ** BEND : t);
  // Round amounts: about two figures that matter, never finer than the field's own step.
  const step = f.kind === "money" ? Math.max(f.step, 10 ** (Math.floor(Math.log10(Math.max(raw, 1))) - 1) / 2) : f.step;
  return Number(Math.max(f.min, Math.min(f.max, Math.round(raw / step) * step)).toFixed(4));
}
const SIDE: Partial<Record<Amount["kind"], string>> = { percent: "%", years: "yr", months: "mo" };
const box = "rounded-md border border-border bg-card tabular-nums outline-none focus:border-brand";

/** One thing to enter: a number with a slider, a choice, a date, or a list of dated amounts. */
export function Entry({ f, value, set }: { f: Field; value: string; set: (v: string) => void }) {
  if (f.kind === "choice") return (
    <div>
      <p id={`f-${f.id}`} className="text-sm t-mid">{f.label}</p>
      <div role="group" aria-labelledby={`f-${f.id}`} className="seg mt-1.5 !flex w-full">{f.options.map(([v, label]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => set(v)} className="min-w-0 flex-1 justify-center !px-1.5 leading-tight">{label}</button>)}</div>
      {f.hint && <p className="mt-1.5 t-caption">{f.hint}</p>}
    </div>
  );
  if (f.kind === "date") return (
    <label className="flex items-center justify-between gap-3 text-sm"><span className="t-mid">{f.label}</span><input type="date" value={value} onChange={(e) => set(e.target.value)} className={cn(box, "h-11 px-3")} /></label>
  );
  if (f.kind === "flows") return <Flows f={f} value={value} set={set} />;
  const wrong = outOf(f, value), v = Number(value), words = wrong ?? (f.kind === "money" && v >= 100_000 ? money(v) : f.kind === "months" && v > 12 ? span(v) : "");
  const t = place(f, Number.isFinite(v) ? v : f.min);
  return (
    <div>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="t-mid">{f.label}</span>
        <span className="relative shrink-0">
          <input type="number" inputMode="decimal" min={0} step="any" value={value} aria-invalid={!!wrong} onChange={(e) => set(e.target.value)} className={cn(box, "no-spin h-11 px-3 text-right font-medium", f.kind === "money" ? "w-36" : "w-28", SIDE[f.kind] && "pr-9", wrong && "border-danger")} />
          {SIDE[f.kind] && <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs t-muted">{SIDE[f.kind]}</span>}
        </span>
      </label>
      {/* The box above does the same for a keyboard or a screen reader. */}
      <input aria-hidden tabIndex={-1} type="range" min={0} max={1000} value={Math.round(t * 1000)} onChange={(e) => set(String(at(f, Number(e.target.value) / 1000)))} className="slider mt-1 block !h-8 w-full" style={{ ["--at" as string]: `${t * 100}%` }} />
      {(f.hint || words) && <p className="-mt-0.5 flex justify-between gap-3 t-caption"><span>{f.hint}</span><span className={cn("shrink-0 tabular-nums", wrong && "text-danger")}>{words}</span></p>}
    </div>
  );
}

type Row = { day: string; amount: string; out: boolean };
const read = (v: string): Row[] => v.split(";").filter(Boolean).map((r) => { const [day, amount = ""] = r.split(":"); return { day, amount: amount.replace("-", ""), out: amount.startsWith("-") }; });
const write = (rows: Row[]) => rows.map((r) => `${r.day}:${r.out ? "-" : ""}${r.amount}`).join(";");
function Flows({ f, value, set }: { f: Field; value: string; set: (v: string) => void }) {
  const rows = read(value), change = (i: number, to: Partial<Row>) => set(write(rows.map((r, k) => (k === i ? { ...r, ...to } : r))));
  return (
    <fieldset>
      <legend className="text-sm t-mid">{f.label}</legend>
      <ul className="mt-2 space-y-2">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 rounded-md bg-bg-2 p-2">
            <input type="date" aria-label={`Date ${i + 1}`} value={r.day} onChange={(e) => change(i, { day: e.target.value })} className={cn(box, "h-11 min-w-0 flex-1 px-2 text-sm")} />
            <input type="number" inputMode="decimal" min={0} aria-label={`Amount ${i + 1} in rupees`} value={r.amount} onChange={(e) => change(i, { amount: e.target.value.replace("-", "") })} className={cn(box, "no-spin h-11 w-28 px-2 text-right text-sm font-medium")} />
            <div role="group" aria-label={`Row ${i + 1}`} className="seg flex-1">{[true, false].map((o) => <button key={String(o)} type="button" aria-pressed={r.out === o} onClick={() => change(i, { out: o })} className="flex-1 justify-center">{o ? "Put in" : "Got back"}</button>)}</div>
            <button type="button" aria-label={`Remove row ${i + 1}`} disabled={rows.length < 3} onClick={() => set(write(rows.filter((_, k) => k !== i)))} className="grid h-11 w-9 place-items-center t-muted disabled:opacity-30"><X className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <button type="button" disabled={rows.length > 23} onClick={() => set(write([...rows, { day: rows.at(-1)?.day ?? "", amount: "", out: true }]))} className="btn-ghost mt-2"><Plus className="h-4 w-4" /> Add a row</button>
      {f.hint && <p className="mt-1 t-caption">{f.hint}</p>}
    </fieldset>
  );
}
