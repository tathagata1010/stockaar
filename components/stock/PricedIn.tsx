"use client";

import { useState } from "react";
import { LATER_GROWTH, DEFAULT_WANT, growthPricedIn } from "@/lib/priced-in";
import { cn, formatINR } from "@/lib/utils";

const WANTS = [10, DEFAULT_WANT, 15];

type Props = { name: string; price: number | null; pe: number | null; past3: number | null; lastQuarter: number | null };

/** Turns a P/E into a question anyone can judge: can this company really grow that fast? */
export function PricedIn({ name, price, pe, past3, lastQuarter }: Props) {
  const [want, setWant] = useState(DEFAULT_WANT);
  const need = growthPricedIn(pe, want);
  if (need === null) return <p className="text-sm t-muted">{name} has no profit over the past year, so this cannot be worked out.</p>;

  const bars = [
    { label: "Price assumes", note: "a year, for ten years", value: need, tone: "bg-mark" },
    ...(past3 === null ? [] : [{ label: "It managed", note: "a year, past three years", value: past3, tone: "bg-brand" }]),
    ...(lastQuarter === null ? [] : [{ label: "Latest quarter", note: "against a year ago", value: lastQuarter, tone: "bg-border-strong" }]),
  ];
  const widest = Math.max(10, need, Math.min(100, ...bars.map((b) => Math.abs(b.value))), past3 === null ? 0 : Math.min(100, Math.abs(past3)));
  const show = (v: number) => (v > 1000 ? "Over 1,000%" : `${v.toFixed(0)}%`);
  const gap = past3 === null ? null : need - past3;

  return (
    <div>
      <p className="max-w-2xl text-lg leading-relaxed">
        {need <= 0
          ? <>At {price ? formatINR(price) : "this price"}, {name} would pay {want}% a year even if its profit <b>never grew</b>.</>
          : <>At {price ? formatINR(price) : "this price"}, {name} pays {want}% a year only if its profit grows about <b>{need >= 80 ? "80% or more" : show(need)} every year for ten years</b>.</>}
        {gap !== null && (
          <> {gap > 3 ? "That is more than it has managed lately." : gap < -3 ? "That is less than it has managed lately." : "That is close to what it has managed lately."}</>
        )}
      </p>
      <ul className="mt-5 max-w-2xl space-y-3">
        {bars.map((b) => (
          <li key={b.label} className="grid grid-cols-[130px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
            <span><span className="block font-medium">{b.label}</span><span className="t-caption">{b.note}</span></span>
            <span aria-hidden className="h-5 rounded-sm bg-bg-2">
              <span className={cn("block h-full rounded-sm", b.value < 0 ? "bg-danger" : b.tone)} style={{ width: `${Math.max(1, Math.min(100, (Math.abs(b.value) / widest) * 100))}%` }} />
            </span>
            <span className="min-w-12 text-right font-medium tabular-nums">{show(b.value)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
        <span className="t-mid">What would you want to earn a year?</span>
        <div role="group" aria-label="Yearly return wanted" className="flex overflow-hidden rounded-md border border-border">
          {WANTS.map((w) => (
            <button key={w} type="button" aria-pressed={w === want} onClick={() => setWant(w)} className={cn("h-9 px-3", w === want ? "bg-brand font-medium text-brand-fg" : "hover:bg-bg-2")}>{w}%</button>
          ))}
        </div>
      </div>
      <p className="mt-4 max-w-2xl t-caption">
        Worked out from the P/E of {pe!.toFixed(1)}: all profit counts as yours, and growth slows to {LATER_GROWTH}% after ten years. It shows what the price expects, not what will happen.
      </p>
    </div>
  );
}
