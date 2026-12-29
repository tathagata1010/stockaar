"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/Wordmark";
import { Roll } from "@/components/anim/Roll";
import { useIndexSeen } from "@/lib/live";
import { cn, formatINR, formatPct } from "@/lib/utils";

/**
 * The left of the header. It says where you are: the name of the site at the top of a page, and
 * once the page's own title has scrolled away, that title. On a wide screen it stays the name.
 */
export function Whereabouts() {
  const path = usePathname(), [title, setTitle] = useState<string | null>(null);
  useEffect(() => {
    setTitle(null);
    if (path === "/") return;
    let frame = 0, h1: HTMLElement | null = null;
    const look = () => {
      frame = 0;
      if (!h1?.isConnected) h1 = document.querySelector<HTMLElement>("main h1");
      const box = h1?.getBoundingClientRect();
      setTitle(h1 && box!.height > 0 && box!.bottom < 56 ? h1.textContent : null);
    };
    const on = () => { frame ||= requestAnimationFrame(look); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(frame); };
  }, [path]);
  // The last title stays in place while it slides out.
  const [last, setLast] = useState("");
  if (title && title !== last) setLast(title);
  const slide = "transition-[transform,opacity] duration-200 ease-out";
  return (
    <div className="relative flex h-14 min-w-0 flex-1 items-center overflow-hidden sm:flex-none sm:overflow-visible">
      <Link href="/dashboard" tabIndex={title ? -1 : undefined} className={cn("flex h-12 shrink-0 items-center", slide, title && "max-sm:-translate-y-5 max-sm:opacity-0")}><Wordmark /></Link>
      <button type="button" aria-hidden={!title} tabIndex={title ? undefined : -1} onClick={() => window.scrollTo({ top: 0 })} className={cn("absolute inset-0 flex items-center text-left font-semibold sm:hidden", slide, !title && "pointer-events-none translate-y-5 opacity-0")}>
        <span className="truncate">{last}</span>
      </button>
    </div>
  );
}

type Now = { price: number; pct: number };
const KEPT = "stockaar:nifty", FRESH = 120_000;

/** What the Nifty was, asked for once every couple of minutes at most while somebody moves around. */
function useNifty(path: string): Now | null {
  const [was, setWas] = useState<Now | null>(null), tick = useIndexSeen("nifty-50");
  useEffect(() => {
    // Wider screens have the row of indices, and do not show this.
    if (window.innerWidth >= 640) return;
    let kept: (Now & { at: number }) | null = null;
    try { kept = JSON.parse(sessionStorage.getItem(KEPT) ?? "null"); } catch { /* storage is off */ }
    if (kept) setWas(kept);
    if (kept && Date.now() - kept.at < FRESH) return;
    let live = true;
    fetch("/api/market/ticker").then((r) => (r.ok ? r.json() : null)).then((b) => {
      const n = b?.data?.find((x: { symbol: string }) => x.symbol === "Nifty 50");
      if (!n) return;
      const now = { price: n.last as number, pct: n.changePct as number };
      try { sessionStorage.setItem(KEPT, JSON.stringify({ ...now, at: Date.now() })); } catch { /* storage is off */ }
      if (live) setWas(now);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [path]);
  return tick ? { price: tick[0], pct: tick[1] } : was;
}

/** Phones: the Nifty at the right of the header, on every page. On a company's page, its own price once the big one has scrolled away. */
export function PulseChip() {
  const path = usePathname(), nifty = useNifty(path), symbol = path.startsWith("/stock/") ? decodeURIComponent(path.slice(7)).toUpperCase() : null;
  const [own, setOwn] = useState<(Now & { symbol: string }) | null>(null), [far, setFar] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setOwn((e as CustomEvent<Now & { symbol: string }>).detail);
    window.addEventListener("stockaar:price", on);
    return () => window.removeEventListener("stockaar:price", on);
  }, []);
  useEffect(() => {
    if (!symbol) return;
    const on = () => setFar(window.scrollY > 170);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [symbol]);

  const mine = symbol && far && own?.symbol === symbol ? own : null, now = mine ?? nifty;
  if (!now) return <span className="h-8 w-28 sm:hidden" />;
  const tone = now.pct > 0 ? "text-accent" : now.pct < 0 ? "text-danger" : "text-muted";
  return (
    <Link href={mine ? "#price" : "/dashboard"} aria-label={mine ? `${symbol} ${formatINR(now.price)}, ${formatPct(now.pct)} today` : `Nifty 50 at ${Math.round(now.price).toLocaleString("en-IN")}, ${formatPct(now.pct)} today`} className="shrink-0 rounded-md py-1 text-right text-xs leading-tight tabular-nums max-[340px]:hidden sm:hidden">
      <span key={mine ? "own" : "nifty"} className="sheet-in block">
        <span className="block font-medium">{mine ? <Roll value={now.price} text={formatINR(now.price)} tint /> : <><span className="t-muted">Nifty </span><Roll value={now.price} text={Math.round(now.price).toLocaleString("en-IN")} tint /></>}</span>
        <Roll value={now.pct} text={formatPct(now.pct)} className={cn("block font-medium", tone)} />
      </span>
    </Link>
  );
}

/** Notes on the page which way it is being scrolled, so that the tabs can make room (globals.css). */
export function useScrollWay() {
  useEffect(() => {
    let last = window.scrollY;
    const root = document.documentElement;
    const on = () => {
      // An iPhone bounces past both ends, which is not somebody scrolling back.
      const y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - window.innerHeight));
      if (Math.abs(y - last) < 10) return;
      root.toggleAttribute("data-down", y > last && y > 60);
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); root.removeAttribute("data-down"); };
  }, []);
}
