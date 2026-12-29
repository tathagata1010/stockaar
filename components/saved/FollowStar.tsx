"use client";

import { Star } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { useFollow } from "@/components/saved/useFollow";
import { cn } from "@/lib/utils";

/** A star to follow a company, for a row in a list or a bar of icons. */
export function FollowStar({ symbol, exchange = "NSE", className }: { symbol: string; exchange?: "NSE" | "BSE"; className?: string }) {
  const f = useFollow(symbol, exchange);
  return (
    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); void f.toggle(); }} disabled={f.busy} aria-pressed={f.on} aria-label={f.on ? `${symbol} is on your list` : `Add ${symbol} to your watchlist`} className={cn("relative grid h-11 w-11 shrink-0 place-items-center", className)}>
      {f.now && f.on && <Burst n={12} far={30} />}
      <Star key={f.on ? "on" : "off"} className={cn("h-5 w-5", f.on ? "star-on fill-current text-mark" : "text-muted", f.busy && "opacity-40")} />
    </button>
  );
}
