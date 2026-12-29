"use client";

import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { keepIt, letGo } from "@/components/saved/store";
import { knock } from "@/components/saved/useFollow";
import { StockLogo } from "@/components/StockLogo";
import { readRecent } from "@/components/stock/SinceLastVisit";
import { toast } from "@/lib/toast";
import { MOST, type Kept } from "@/lib/saved";
import { cn } from "@/lib/utils";

/** Names nearly everyone knows, in the order of the alphabet. Not a suggestion to buy. */
const KNOWN: [string, string][] = [["ASIANPAINT", "Asian Paints"], ["BHARTIARTL", "Airtel"], ["ETERNAL", "Zomato"], ["HDFCBANK", "HDFC Bank"], ["INFY", "Infosys"], ["ITC", "ITC"], ["LT", "L&T"], ["MARUTI", "Maruti"], ["RELIANCE", "Reliance"], ["SBIN", "SBI"], ["TCS", "TCS"], ["TITAN", "Titan"]];

/** A dozen logos to tap. Ones opened lately come first, since those are the ones on somebody's mind. */
export function Picker({ kept, onSearch }: { kept: Kept[]; onSearch: () => void }) {
  const [all, setAll] = useState(KNOWN), [just, setJust] = useState<string | null>(null);
  useEffect(() => {
    const mine = readRecent().filter((r) => !KNOWN.some(([s]) => s === r.symbol)).slice(0, 5).map((r): [string, string] => [r.symbol, r.name]);
    setAll([...mine, ...KNOWN].slice(0, 11));
  }, []);
  const on = (s: string) => kept.some((k) => k.s === s);
  const tap = (s: string) => {
    if (on(s)) { letGo(s); return; }
    if (!keepIt(s)) { toast.warn("Your list is full", `It holds ${MOST} companies.`); return; }
    knock();
    setJust(s);
  };
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {all.map(([s, n], i) => (
        <li key={s} className="arrive" style={{ animationDelay: `${i * 30}ms` }}>
          <button type="button" onClick={() => tap(s)} aria-pressed={on(s)} className={cn("card-link relative flex h-full min-h-[92px] w-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-2 text-xs font-medium", on(s) ? "border-mark" : "border-border")}>
            {just === s && on(s) && <Burst n={14} far={46} />}
            <StockLogo symbol={s} size="md" />
            <span className="line-clamp-1 w-full text-center">{n}</span>
            <span aria-hidden className={cn("absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full", on(s) ? "star-on bg-mark text-white" : "text-muted")}>{on(s) ? <Check className="h-3 w-3" strokeWidth={3} /> : <Plus className="h-3.5 w-3.5" />}</span>
          </button>
        </li>
      ))}
      <li>
        <button type="button" onClick={onSearch} className="card-link flex h-full min-h-[92px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong p-2 text-xs font-medium"><span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-bg-2"><Plus className="h-5 w-5" /></span>Another one</button>
      </li>
    </ul>
  );
}
