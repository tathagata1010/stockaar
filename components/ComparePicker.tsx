"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { SymbolPicker } from "@/components/SymbolPicker";
import { MAX_COMPARE, compareHref } from "@/lib/compare";
import { StockLogo } from "@/components/StockLogo";
import { cn } from "@/lib/utils";

/** The companies being compared. The address is the state: every change opens that comparison. */
export function ComparePicker({ symbols = [] }: { symbols?: string[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState(symbols);
  const [pending, start] = useTransition();
  const change = (next: string[]) => {
    setPicked(next);
    if (next.length >= 2) start(() => router.push(compareHref(...next), { scroll: false }));
    else if (symbols.length) start(() => router.push("/compare"));
  };
  return (
    <div className={cn("card p-4", pending && "opacity-60")} aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        {picked.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5 rounded-full border border-border py-1 pl-1.5 pr-1 text-sm font-medium">
            <StockLogo symbol={s} size="xs" />{s}
            <button type="button" onClick={() => change(picked.filter((x) => x !== s))} aria-label={`Remove ${s}`} className="rounded-full p-1 hover:bg-bg-2"><X className="h-3.5 w-3.5" /></button>
          </span>
        ))}
        {picked.length < MAX_COMPARE && (
          <div className="min-w-[220px] flex-1">
            <SymbolPicker size="sm" recentKey="compare-recent" placeholder={picked.length === 0 ? "First company" : picked.length === 1 ? "Second company" : "Add another company"} onSelect={(e) => { if (!picked.includes(e.symbol)) change([...picked, e.symbol]); }} />
          </div>
        )}
      </div>
      <p className="mt-2 t-caption">{picked.length === 1 ? "Add one more to compare." : `Up to ${MAX_COMPARE} companies.`}</p>
    </div>
  );
}
