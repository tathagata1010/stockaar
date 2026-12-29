"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { keepIt, letGo, useKept } from "@/components/saved/store";
import { useOnWatchlist, useSession } from "@/components/useSession";
import { goodMoment } from "@/lib/install";
import { MOST } from "@/lib/saved";
import { toast } from "@/lib/toast";

/** Where somebody's own list is: in their account, or on this phone until they have one. */
export const listHref = (email: string | null) => (email ? "/watchlist" : "/saved");
/** A short knock, on the phones that can. */
export const knock = (ms: number | number[] = 12) => { try { navigator.vibrate?.(ms); } catch { /* not allowed here */ } };

/** Takes a company off this phone's list, with a way back. */
export function takeOff(symbol: string) {
  const undo = letGo(symbol);
  toast.show({ title: `${symbol} is off your list`, action: { label: "Undo", run: undo } });
}

/**
 * Follow a company. With an account it goes on the watchlist there. Without one it is kept on
 * this phone at once: nobody is sent to a login page for pressing a star.
 */
export function useFollow(symbol: string, exchange: "NSE" | "BSE" = "NSE", known?: boolean) {
  const { email, ready } = useSession(), router = useRouter();
  const there = useOnWatchlist(symbol, known), kept = useKept();
  const [mine, setMine] = useState(false), [busy, setBusy] = useState(false), [now, setNow] = useState(false), [error, setError] = useState<string | null>(null);
  useEffect(() => { if (there) setMine(true); }, [there]);
  const here = !email && !!kept?.some((k) => k.s === symbol), on = mine || here;

  const said = useCallback((where: string, onPhone: boolean) => {
    setNow(true);
    knock();
    toast.show({ title: `You follow ${symbol}`, description: onPhone ? "Kept on this phone" : undefined, tone: "success", action: { label: "Your list", href: where } });
    goodMoment(true);
  }, [symbol]);
  const keepHere = useCallback(() => {
    if (!keepIt(symbol, exchange)) { setError(`Your list is full (${MOST}). Take one off to add another.`); toast.warn("Your list is full", `It holds ${MOST} companies. Take one off to add another.`); return; }
    said("/saved", true);
  }, [symbol, exchange, said]);

  const toggle = useCallback(async () => {
    if (busy) return;
    setError(null);
    if (here) { takeOff(symbol); setNow(false); return; }
    // On an account's list, a company is taken off on the list itself.
    if (mine) { router.push("/watchlist"); return; }
    if (ready && !email) { keepHere(); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/watchlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symbol, exchange }) });
      if (res.status === 401) { keepHere(); return; }
      const body = await res.json().catch(() => ({}));
      if (!res.ok && res.status !== 409) { setError(body.error ?? "That did not work. Try again."); toast.warn(body.error ?? "That did not work", "Try again in a moment."); return; }
      setMine(true);
      said("/watchlist", false);
      router.refresh();
    } catch {
      setError("No connection. Try again.");
      toast.warn("No connection", "Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }, [busy, here, mine, ready, email, symbol, exchange, keepHere, said, router]);

  return { on, busy, now, error, toggle, /** Where the list is. */ href: listHref(email) };
}
