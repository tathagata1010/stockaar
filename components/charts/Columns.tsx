"use client";

import { useState } from "react";
import { cn, formatMoney } from "@/lib/utils";

/** d1 to d4 are the data colours in globals.css, checked for colour blindness. "soft" is for context. */
export type Tone = "d1" | "d2" | "d3" | "d4" | "soft" | "ink";
export type ColumnSeries = { name: string; tone: Tone; values: (number | null | undefined)[] };
export const TONE: Record<Tone, string> = { d1: "bg-d1", d2: "bg-d2", d3: "bg-d3", d4: "bg-d4", soft: "bg-border-strong", ink: "bg-brand" };

type Unit = "crore" | "percent" | "change" | "times" | "rupees";
const show = (v: number, unit: Unit, currency?: string) =>
  unit === "crore" ? formatMoney(v * 1e7, currency)
  : unit === "percent" ? `${v.toFixed(Math.abs(v) < 10 ? 1 : 0)}%`
  : unit === "change" ? `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1)}%`
  : unit === "rupees" ? `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
  : v.toFixed(1);

/** Round numbers for the lines across, always including zero. */
export function ticksFor(lo: number, hi: number, about = 4): number[] {
  const span = hi - lo || 1, raw = span / about, power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = Math.floor(lo / step) * step; t <= hi + step * 0.999; t += step) out.push(Math.abs(t) < step / 1e6 ? 0 : t);
  return out;
}
const short = (v: number, unit: Unit) => (unit === "crore" ? (Math.abs(v) >= 100_000 ? `${(v / 100_000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L` : Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}k` : v.toLocaleString("en-IN", { maximumFractionDigits: 1 })) : `${unit === "rupees" ? "₹" : ""}${v.toLocaleString("en-IN", { maximumFractionDigits: 1 })}${unit === "times" || unit === "rupees" ? "" : "%"}`);

/**
 * Columns over time, side by side or stacked. The legend doubles as the reading: it shows
 * the figures of the column under the pointer, or of the latest one.
 */
export function Columns({ labels, series, unit = "crore", stacked = false, note, tall = false, currency }: { labels: string[]; series: ColumnSeries[]; unit?: Unit; stacked?: boolean; note?: string; tall?: boolean; currency?: string }) {
  const [at, setAt] = useState<number | null>(null);
  const on = at ?? labels.length - 1;
  const all = labels.flatMap((_, i) => (stacked ? [series.reduce((sum, s) => sum + Math.max(0, s.values[i] ?? 0), 0)] : series.map((s) => s.values[i] ?? 0)));
  const least = Math.min(0, ...all), most = Math.max(0, ...all);
  let ticks = ticksFor(least, most);
  // A sliver on one side of zero gets the room it needs, not a whole empty step.
  const step = ticks[1] - ticks[0], sliver = least < 0 && least > -step * 0.4, cap = most > 0 && most < step * 0.4 && least < 0;
  if (sliver) ticks = ticks.filter((t) => t >= 0);
  if (cap) ticks = ticks.filter((t) => t <= 0);
  const lo = sliver ? least * 1.3 : ticks[0], hi = cap ? most * 1.3 : ticks.at(-1)!, y = (v: number) => ((v - lo) / (hi - lo)) * 100;
  if (labels.length < 1 || !all.some((v) => v !== 0)) return null;
  return (
    <div onPointerLeave={() => setAt(null)}>
      <div className="flex min-h-10 flex-wrap items-end gap-x-6 gap-y-1.5 text-sm">
        <span className="pb-px font-semibold">{labels[on]}</span>
        {series.map((s) => (
          <span key={s.name}>
            <span className="flex items-center gap-1.5 text-xs t-muted"><span aria-hidden className={cn("h-2.5 w-2.5 rounded-[3px]", TONE[s.tone])} />{s.name}</span>
            <span className="font-semibold tabular-nums">{s.values[on] == null ? "—" : show(s.values[on]!, unit, currency)}</span>
          </span>
        ))}
      </div>
      <div className={cn("relative mt-3 pl-10", tall ? "h-56" : "h-44")}>
        {ticks.map((t) => (
          <span key={t} aria-hidden className={cn("absolute left-10 right-0 border-t", t === 0 ? "border-border-strong" : "border-hairline")} style={{ bottom: `${y(t)}%` }}>
            <span className="absolute -left-10 -top-2 w-8 text-right text-[11px] leading-4 tabular-nums t-muted">{short(t, unit)}</span>
          </span>
        ))}
        <div className="relative flex h-full">
          {labels.map((l, i) => {
            let base = 0;
            return (
              <button key={l} type="button" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}
                aria-label={`${l}: ${series.map((s) => `${s.name} ${s.values[i] == null ? "not reported" : show(s.values[i]!, unit, currency)}`).join(", ")}`}
                className={cn("relative h-full min-w-0 flex-1 cursor-default rounded-md", i === on && "bg-bg-2/70")}>
                {stacked ? (
                  <span className="absolute inset-y-0 left-1/2 w-3/5 max-w-10 -translate-x-1/2"><span className="col-in absolute inset-0" style={{ ["--i" as string]: i }}>
                    {series.map((s, k) => {
                      const v = Math.max(0, s.values[i] ?? 0), from = base; base += v;
                      const last = !series.slice(k + 1).some((x) => (x.values[i] ?? 0) > 0);
                      return v > 0 && <span key={s.name} className={cn("absolute inset-x-0 border-t-2 border-card", last && "rounded-t", TONE[s.tone])} style={{ bottom: `${y(from)}%`, height: `${y(from + v) - y(from)}%` }} />;
                    })}
                  </span></span>
                ) : (
                  <span className="absolute inset-y-0 left-1/2 flex w-3/4 -translate-x-1/2 justify-center gap-0.5" style={{ maxWidth: series.length * 26 }}>
                    {series.map((s) => {
                      const v = s.values[i] ?? 0;
                      return (
                        <span key={s.name} className="relative h-full flex-1">
                          {v !== 0 && <span className={cn("col-in absolute inset-x-0 min-h-[2px]", v < 0 ? "from-top rounded-b" : "rounded-t", TONE[s.tone])} style={{ ["--i" as string]: i, bottom: `${y(Math.min(0, v))}%`, height: `${Math.abs(y(v) - y(0))}%` }} />}
                        </span>
                      );
                    })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div aria-hidden className="mt-2 flex pl-10">{labels.map((l, i) => <span key={l} className={cn("flex min-w-0 flex-1 justify-center whitespace-nowrap text-[11px]", i === on ? "font-semibold" : "t-muted", labels.length > 6 && (on - i) % 2 !== 0 && "max-sm:invisible")}>{l}</span>)}</div>
      {note && <p className="mt-2 t-caption">{note}</p>}
    </div>
  );
}
