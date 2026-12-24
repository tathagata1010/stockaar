"use client";

import { useState } from "react";
import { cn, formatINR } from "@/lib/utils";

/**
 * Price is profit per share times P/E, so two sliders show what each would do. The person
 * sets both numbers and we only multiply them; nothing here is our view of the price.
 */
export function WhatIf({ price, eps, pe, past }: { price: number; eps: number; pe: number; /** P/E at past year ends, for one-tap settings. */ past: number[] }) {
  const [growth, setGrowth] = useState(0);
  const [multiple, setMultiple] = useState(Number(pe.toFixed(1)));
  const top = Math.ceil(Math.max(pe * 1.5, ...past, 30) / 10) * 10;
  const result = eps * (1 + growth / 100) * multiple, change = (result / price - 1) * 100;
  const sorted = [...past].sort((a, b) => a - b), usual = sorted[Math.floor(sorted.length / 2)];
  const quick = [{ label: "Now", v: pe }, ...(sorted.length > 1 ? [{ label: "Lowest", v: sorted[0] }, { label: "Usual", v: usual }, { label: "Highest", v: sorted.at(-1)! }] : [])];
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_240px]">
      <div className="space-y-6">
        <label className="block text-sm">
          <span className="flex items-baseline justify-between gap-3"><span className="font-medium">If yearly profit changes by</span><output className="text-lg font-semibold tabular-nums">{growth > 0 ? "+" : growth < 0 ? "−" : ""}{Math.abs(growth)}%</output></span>
          <input type="range" min={-50} max={100} step={5} value={growth} onChange={(e) => setGrowth(Number(e.target.value))} className="slider mt-3 w-full" style={{ ["--at" as string]: `${((growth + 50) / 150) * 100}%` }} />
          <span className="mt-1 flex justify-between text-xs t-muted"><span>Halves</span><span>Doubles</span></span>
        </label>
        <div>
          <label className="block text-sm">
            <span className="flex items-baseline justify-between gap-3"><span className="font-medium">And people pay, per ₹1 of profit</span><output className="text-lg font-semibold tabular-nums">₹{multiple.toFixed(1)}</output></span>
            <input type="range" min={1} max={top} step={0.5} value={multiple} onChange={(e) => setMultiple(Number(e.target.value))} className="slider mt-3 w-full" style={{ ["--at" as string]: `${((multiple - 1) / (top - 1)) * 100}%` }} />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quick.map((q) => <button key={q.label} type="button" aria-pressed={Math.abs(multiple - q.v) < 0.3} onClick={() => setMultiple(Number(q.v.toFixed(1)))} className="pill">{q.label} {q.v.toFixed(1)}</button>)}
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center rounded-lg bg-bg-2 p-5" aria-live="polite">
        <div className="text-sm t-muted">The price would be</div>
        <div className="mt-1 text-3xl font-semibold tabular-nums">{formatINR(result)}</div>
        <div className="mt-1 text-sm"><span className={cn("font-medium tabular-nums", change > 0.05 ? "text-accent" : change < -0.05 ? "text-danger" : undefined)}>{Math.abs(change) < 0.05 ? "The same as" : `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(0)}% from`}</span> <span className="t-mid">today&apos;s {formatINR(price)}</span></div>
        <button type="button" onClick={() => { setGrowth(0); setMultiple(Number(pe.toFixed(1))); }} className="mt-3 self-start text-xs underline underline-offset-4">Start again</button>
      </div>
    </div>
  );
}
