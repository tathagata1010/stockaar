"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { rupees, signed } from "@/components/holdings/store";
import { StockLogo } from "@/components/StockLogo";
import type { Book, Held } from "@/lib/holdings/types";
import type { Holding, Sold } from "@/lib/holdings/work";
import type { Sector } from "@/lib/nse-symbols";
import { cn, formatPct } from "@/lib/utils";

const tone = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");
const count = (q: number) => q.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const price = (p: number) => `₹${p.toLocaleString("en-IN", { maximumFractionDigits: p < 100 ? 2 : 0 })}`;
const month = (d: string) => new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
export const COVER = "₹ ••••";

const SORTS = { value: ["Largest", (h: Holding) => h.value], best: ["Best", (h: Holding) => h.gainPct], worst: ["Worst", (h: Holding) => -h.gainPct], today: ["Today", (h: Holding) => h.today / (h.value - h.today || 1)] } as const;
type SortId = keyof typeof SORTS;
const FIRST = 8;
const GRID = "gap-x-3 sm:grid-cols-[auto_minmax(0,1.5fr)_minmax(0,1fr)_84px_104px]";

/** What is held now: one line of figures each, and a bar for its size among the rest. */
export function HeldRows({ list, unknown, book, hidden }: { list: Holding[]; unknown: Held[]; book: Book; hidden: boolean }) {
  const [by, setBy] = useState<SortId>("value"), [all, setAll] = useState(false);
  const sorted = useMemo(() => [...list].sort((a, b) => SORTS[by][1](b) - SORTS[by][1](a)), [list, by]), most = Math.max(...list.map((h) => h.share), 1);
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="t-h3">{list.length} {list.length === 1 ? "holding" : "holdings"}</h2>
        {list.length > 2 && <div className="seg" role="group" aria-label="Order by">{(Object.keys(SORTS) as SortId[]).map((s) => <button key={s} type="button" aria-pressed={by === s} onClick={() => setBy(s)}>{SORTS[s][0]}</button>)}</div>}
      </div>
      <div aria-hidden className={cn(GRID, "mt-3 hidden border-b border-hairline pb-2 text-sm t-muted sm:grid")}><span className="w-8" /><span>Company</span><span>Share of your money</span><span className="text-right">Today</span><span className="text-right">Worth</span></div>
      <ul className="mt-2 divide-y divide-hairline sm:mt-0">
        {(all ? sorted : sorted.slice(0, FIRST)).map((h) => (
          <li key={h.s}>
            <Link prefetch={false} href={book.stocks[h.s]?.fund ? "/etfs" : `/stock/${encodeURIComponent(h.s)}`} className={cn("group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center py-3", GRID)}>
              <StockLogo symbol={h.s} sector={h.c as Sector} size="sm" />
              <span className="min-w-0">
                <span className="block truncate font-medium group-hover:underline">{h.n}</span>
                <span className="block truncate text-sm t-muted">{hidden ? "" : `${count(h.q)} at `}{price(h.a)}<span className="max-sm:hidden"> · now {price(h.price!)}</span>{h.since && <span className="max-sm:hidden"> · since {month(h.since)}</span>}</span>
              </span>
              <span className="flex items-center gap-2 max-sm:order-last max-sm:col-span-3 max-sm:mt-2">
                <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-bg-2"><span className={cn("bar-in block h-full rounded-full", h.share > 25 && list.length > 1 ? "bg-warning" : "bg-d1")} style={{ width: `${Math.max(1.5, (h.share / most) * 100)}%` }} /></span>
                <span className="w-9 shrink-0 text-right text-sm tabular-nums t-mid">{Math.round(h.share)}%</span>
              </span>
              <span className="text-right text-sm tabular-nums max-sm:hidden"><span className={tone(h.today)}>{formatPct((h.today / (h.value - h.today || 1)) * 100)}</span></span>
              <span className="text-right tabular-nums"><span className="block font-medium">{hidden ? COVER : rupees(h.value)}</span><span className={cn("block text-sm", tone(h.gain))}>{formatPct(h.gainPct)}</span></span>
            </Link>
          </li>
        ))}
      </ul>
      {sorted.length > FIRST && <button type="button" onClick={() => setAll((v) => !v)} className="btn-ghost mt-3 !min-h-11 w-full sm:w-auto">{all ? "Show fewer" : `Show all ${sorted.length}`}</button>}
      {unknown.length > 0 && <p className="mt-4 border-t border-hairline pt-4 text-sm t-mid">Left out of the totals, because we have no price for {unknown.length === 1 ? "it" : "them"}: {unknown.slice(0, 12).map((u) => u.s).join(", ")}{unknown.length > 12 ? ` and ${unknown.length - 12} more` : ""}. We cover {Object.keys(book.stocks).length.toLocaleString("en-IN")} NSE companies and funds.</p>}
    </section>
  );
}

/** What was sold, what it made, and what the share has done since. */
export function SoldRows({ list, made, hidden }: { list: Sold[]; made: number; hidden: boolean }) {
  const [all, setAll] = useState(false), rose = list.filter((x) => (x.since ?? 0) > 0).length, known = list.filter((x) => x.since !== null).length;
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h2 className="t-h3">{hidden ? "What your sales made" : <>Your sales made <span className={tone(made)}>{signed(made)}</span></>}</h2>
      {known > 0 && <p className="mt-0.5 text-sm t-mid">{known === 1 ? `The share has ${rose ? "risen" : "not risen"} since you sold it.` : `${rose} of ${known} have risen since you sold them.`}</p>}
      <ul className="mt-2 divide-y divide-hairline">
        {(all ? list : list.slice(0, FIRST)).map((x) => (
          <li key={x.s}>
            <Link prefetch={false} href={`/stock/${encodeURIComponent(x.s)}`} className="group grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 py-3 sm:gap-x-8">
              <StockLogo symbol={x.s} size="sm" />
              <span className="min-w-0"><span className="block truncate font-medium group-hover:underline">{x.n}</span><span className="block truncate text-sm t-muted">{hidden ? "" : `${count(x.q)} sold, `}last in {month(x.last)}</span></span>
              <span className="text-right text-sm tabular-nums"><span className="block t-muted">Made</span><span className={cn("font-medium", tone(x.made))}>{hidden ? formatPct(x.got - x.made > 0 ? (x.made / (x.got - x.made)) * 100 : 0) : signed(x.made)}</span></span>
              <span className="w-[68px] text-right text-sm tabular-nums"><span className="block t-muted">Since</span><span className="font-medium">{x.since === null ? "–" : `${x.since > 0 ? "+" : ""}${Math.round(x.since)}%`}</span></span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length > FIRST && <button type="button" onClick={() => setAll((v) => !v)} className="btn-ghost mt-3 !min-h-11 w-full sm:w-auto">{all ? "Show fewer" : `Show all ${list.length}`}</button>}
    </section>
  );
}
