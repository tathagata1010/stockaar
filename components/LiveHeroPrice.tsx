"use client";

import { useEffect, useState } from "react";
import { PricesAt } from "@/components/anim/Live";
import { Roll } from "@/components/anim/Roll";
import { isMarketOpen } from "@/lib/constants";
import { useTick } from "@/lib/live";
import type { Quote } from "@/lib/upstox";
import { cn, formatINR, formatPct } from "@/lib/utils";

const POLL_MS = 60_000;

/** The price at the head of a stock page. It follows the shared price file, and asks for itself only when a company is not in it. */
export function LiveHeroPrice({ initial, symbol, exchange, open: wasOpen }: { initial: Quote; symbol: string; exchange: "NSE" | "BSE"; /** Whether the market was open when the page was made, which can be some minutes ago. */ open: boolean }) {
  const [own, setOwn] = useState(initial), [open, setOpen] = useState(wasOpen), tick = useTick(exchange === "NSE" ? symbol : ""), shared = !!tick;

  useEffect(() => {
    const look = () => setOpen(isMarketOpen()), timer = setInterval(look, POLL_MS);
    look();
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (shared) return;
    const ask = async () => {
      if (document.visibilityState !== "visible" || !isMarketOpen()) return;
      try {
        const res = await fetch(`/api/quote/${encodeURIComponent(symbol)}?exchange=${exchange}`), next = res.ok ? ((await res.json())?.data as Quote | undefined) : undefined;
        if (next?.lastPrice) setOwn(next);
      } catch { /* The price already shown stays. */ }
    };
    const timer = setInterval(ask, POLL_MS);
    return () => clearInterval(timer);
  }, [symbol, exchange, shared]);

  const price = tick?.[0] ?? own.lastPrice, pct = tick?.[1] ?? own.changePct, change = tick ? price - price / (1 + pct / 100) : own.change;
  // The short head beside the tabs shows the same price.
  useEffect(() => { window.dispatchEvent(new CustomEvent("stockaar:price", { detail: { symbol, price, pct } })); }, [symbol, price, pct]);

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <Roll value={price} text={formatINR(price)} tint className="text-3xl font-semibold tabular-nums" />
        <span className={cn("font-medium tabular-nums", change >= 0 ? "text-accent" : "text-danger")}>
          <Roll value={change} text={`${change > 0 ? "+" : ""}${change.toFixed(2)}`} /> (<Roll value={pct} text={formatPct(pct)} />)
        </span>
      </div>
      <p className="mt-1 t-caption">{open ? "Market open" : "Market closed"} · <PricesAt>prices may be 15 min late</PricesAt></p>
    </div>
  );
}
