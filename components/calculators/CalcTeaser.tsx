"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Roll } from "@/components/anim/Roll";
import { money, rupees } from "@/lib/calc/say";
import { sipFutureValue } from "@/lib/calculators";
import { cn } from "@/lib/utils";

const YEARS = [5, 10, 15, 20, 25], RATE = 12;
const QUICK = [["Loan EMI", "/calculators/emi"], ["Income tax", "/calculators/income-tax"], ["Retirement", "/calculators/retirement"]] as const;

/** One slider on the home page: what a monthly amount grows to, five times over. */
export function CalcTeaser({ count, className }: { count: number; className?: string }) {
  const [monthly, setMonthly] = useState(10_000), rows = YEARS.map((y) => ({ y, ...sipFutureValue({ monthly, annualRatePct: RATE, years: y }) })), last = rows.at(-1)!;
  return (
    <section className={cn("card flex flex-col p-4 sm:p-6", className)}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="t-h2">What could a SIP become?</span><span className="text-sm t-muted">{count} calculators</span></p>
      <label className="mt-3 block"><span className="flex items-baseline justify-between text-sm"><span className="t-mid">Each month</span><Roll value={monthly} text={rupees(monthly)} className="text-lg font-semibold tabular-nums" /></span>
        <input type="range" min={500} max={100_000} step={500} value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="slider mt-1 w-full" style={{ ["--at" as string]: `${((monthly - 500) / 99_500) * 100}%` }} /></label>
      <ul className="mt-2 flex h-32 gap-2 max-sm:h-[136px]">{rows.map((r, i) => (
        <li key={r.y} className="flex min-w-0 flex-1 flex-col items-center justify-end">
          <span className="text-center text-xs font-semibold leading-tight tabular-nums">{money(r.value)}</span>
          <span aria-hidden className="col-in mt-1 w-full max-w-12 overflow-hidden rounded-t-[4px] bg-d2" style={{ height: Math.max(4, (r.value / last.value) * 84), ["--i" as string]: i }}><span className="block" style={{ height: `${(r.gain / r.value) * 100}%` }} /><span className="block bg-d1" style={{ height: `${(r.invested / r.value) * 100}%` }} /></span>
          <span className="mt-1 text-xs t-muted">{r.y} yrs</span>
        </li>
      ))}</ul>
      <p className="mt-2 text-xs t-muted">Blue is your own money. Growth at an assumed {RATE}% a year.</p>
      <p className="mt-auto flex flex-wrap items-center justify-between gap-x-4 pt-2 text-sm">
        <span className="flex gap-3 max-sm:hidden">{QUICK.map(([label, href]) => <Link key={href} href={href} prefetch={false} className="inline-flex min-h-10 items-center underline underline-offset-4">{label}</Link>)}</span>
        <Link href={`/tools/sip-calculator#monthly=${monthly}`} prefetch={false} className="group inline-flex min-h-10 items-center gap-1 font-medium">Change anything<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>
      </p>
    </section>
  );
}
