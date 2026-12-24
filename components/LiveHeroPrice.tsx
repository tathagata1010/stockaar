"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR, formatPct, cn } from "@/lib/utils";
import type { Quote } from "@/lib/upstox";
import { isMarketOpen } from "@/lib/constants";
import { FlashNumber } from "@/components/anim/FlashNumber";

const POLL_MS = 30_000;

export function LiveHeroPrice({
  initial,
  symbol,
  exchange,
}: {
  initial: Quote;
  symbol: string;
  exchange: "NSE" | "BSE";
}) {
  const [quote, setQuote] = useState<Quote>(initial);
  const [updatedAgo, setUpdatedAgo] = useState<number>(0);
  const updatedAtRef = useRef<number>(initial.updatedAt);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function tick() {
      if (document.visibilityState !== "visible" || !isMarketOpen()) {
        timer = setTimeout(tick, POLL_MS);
        return;
      }
      try {
        const res = await fetch(`/api/quote/${encodeURIComponent(symbol)}?exchange=${exchange}`);
        if (res.ok) {
          const json = await res.json();
          const next = json?.data as Quote | undefined;
          if (!cancelled && next?.lastPrice) {
            setQuote((prev) =>
              prev.lastPrice === next.lastPrice &&
              prev.change === next.change &&
              prev.dayHigh === next.dayHigh &&
              prev.dayLow === next.dayLow
                ? prev
                : next,
            );
            updatedAtRef.current = next.updatedAt;
          }
        }
      } catch {}
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    }

    timer = setTimeout(tick, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [symbol, exchange]);

  useEffect(() => {
    const id = setInterval(() => {
      setUpdatedAgo(Math.max(0, Math.floor((Date.now() - updatedAtRef.current) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // The short head beside the tabs shows the same price.
  useEffect(() => { window.dispatchEvent(new CustomEvent("stockaar:price", { detail: { symbol, price: quote.lastPrice, pct: quote.changePct } })); }, [symbol, quote.lastPrice, quote.changePct]);

  const up = quote.change >= 0;
  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-3xl font-semibold tabular-nums">
          <FlashNumber value={quote.lastPrice} format={(n) => formatINR(n)} />
        </span>
        <span className={cn("font-medium tabular-nums", up ? "text-accent" : "text-danger")}>
          {quote.change > 0 ? "+" : ""}{quote.change.toFixed(2)} (<FlashNumber value={quote.changePct} format={(n) => formatPct(n)} flashOn="sign" />)
        </span>
      </div>
      <p className="mt-1 t-caption">
        {isMarketOpen() ? "Market open" : "Market closed"} · checked {updatedAgo < 60 ? `${updatedAgo}s` : `${Math.floor(updatedAgo / 60)}m`} ago · may be 15 min late
      </p>
    </div>
  );
}
