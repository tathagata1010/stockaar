"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, Star } from "lucide-react";
import { Burst } from "@/components/anim/Burst";
import { useOnWatchlist } from "@/components/useSession";

const cls = "relative flex h-12 w-11 items-center justify-center";

/** Watchlist and price alert as two icons, for the bar at the foot of a stock page on phones. */
export function QuickActions({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const onList = useOnWatchlist(symbol);
  const [added, setAdded] = useState(false), [busy, setBusy] = useState(false), [now, setNow] = useState(false);
  useEffect(() => { if (onList) setAdded(true); }, [onList]);

  async function add() {
    if (added || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/watchlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symbol, exchange }) });
      if (res.status === 401) { window.location.href = `/auth/login?next=${encodeURIComponent(window.location.pathname)}`; return; }
      if (res.ok) { setAdded(true); setNow(true); }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={add} disabled={busy || added} aria-label={added ? `${symbol} is on your watchlist` : `Add ${symbol} to your watchlist`} className={cls}>
        {now && <Burst n={12} far={30} />}{added ? <Check className="h-5 w-5 text-accent" /> : <Star className={busy ? "h-5 w-5 opacity-40" : "h-5 w-5"} />}
      </button>
      <Link href={`/alerts?symbol=${encodeURIComponent(symbol)}`} aria-label={`Set a price alert for ${symbol}`} className={cls}><Bell className="h-5 w-5" /></Link>
    </>
  );
}
