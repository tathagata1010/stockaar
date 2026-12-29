"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { useFollow } from "@/components/saved/useFollow";

/** `alreadyAdded`: leave out to check in the browser, so the page itself can be cached. */
export function AddStockDetailButton({ symbol, exchange, alreadyAdded }: { symbol: string; exchange: "NSE" | "BSE"; alreadyAdded?: boolean }) {
  const f = useFollow(symbol, exchange, alreadyAdded);
  if (f.on) {
    return (
      <Link href={f.href} className="btn-ghost relative !min-h-11">
        {f.now && <Burst far={84} />}<Star aria-hidden className="h-4 w-4 fill-current text-mark" />On your list
      </Link>
    );
  }
  return (
    <button type="button" onClick={f.toggle} disabled={f.busy} className="btn-brand !min-h-11 disabled:opacity-60 max-[380px]:!px-1.5">
      <Star aria-hidden className="h-4 w-4" />{f.busy ? "Adding…" : "Add to watchlist"}
    </button>
  );
}
