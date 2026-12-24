"use client";

import { useEffect, useState } from "react";
import { StockLogo } from "@/components/StockLogo";
import { cn, formatINR, formatPct } from "@/lib/utils";

/** Which stock this is and its price, for when the head of the page has scrolled away. Follows the live price above. */
export function CompactHead({ symbol, price, pct }: { symbol: string; price: number; pct: number }) {
  const [now, setNow] = useState({ price, pct });
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ symbol: string; price: number; pct: number }>).detail; if (d?.symbol === symbol) setNow({ price: d.price, pct: d.pct }); };
    window.addEventListener("stockaar:price", on);
    return () => window.removeEventListener("stockaar:price", on);
  }, [symbol]);
  return (
    <button type="button" onClick={() => window.scrollTo({ top: 0 })} title="Back to the top" className="flex items-center gap-2 text-sm">
      <StockLogo symbol={symbol} size="xs" />
      <span className="font-semibold">{symbol}</span>
      <span className="tabular-nums">{formatINR(now.price)}</span>
      <span className={cn("tabular-nums", now.pct >= 0 ? "text-accent" : "text-danger")}>{formatPct(now.pct)}</span>
    </button>
  );
}
