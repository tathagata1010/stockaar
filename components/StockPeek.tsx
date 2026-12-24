"use client";

// Rest the pointer on any company's name, anywhere in the app, and a small card opens with its
// year, a few figures and the ways on. One listener for the whole page, so no list has to ask for it.
// Only for a mouse: on a phone a tap opens the page itself.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StockLogo } from "@/components/StockLogo";
import type { Peek } from "@/app/api/stocks/[symbol]/peek/route";
import { cn, formatINR, formatPct } from "@/lib/utils";

const WIDE = 312, TALL = 292;
const seen = new Map<string, Peek>();
const colour = (v: number) => (v >= 0 ? "text-accent" : "text-danger");

export function StockPeek() {
  const path = usePathname(), box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<{ symbol: string; data: Peek; left: number; top: number } | null>(null);

  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let wait: ReturnType<typeof setTimeout> | undefined, over: Element | null = null;
    const shut = () => { clearTimeout(wait); over = null; setOpen(null); };
    const enter = (e: PointerEvent) => {
      const at = e.target as Element;
      if (box.current?.contains(at)) { clearTimeout(wait); return; }
      const link = at.closest?.<HTMLAnchorElement>('a[href^="/stock/"]') ?? null;
      if (link && link === over) return;
      clearTimeout(wait);
      over = link;
      // A moment's grace, so the pointer can cross into the card.
      if (!link || link.closest("[data-nopeek]") || link.pathname === window.location.pathname) { wait = setTimeout(() => setOpen(null), 180); return; }
      const symbol = decodeURIComponent(link.pathname.split("/")[2] ?? "");
      wait = setTimeout(async () => {
        // Asked for early and shown a little later, so passing over a list opens nothing.
        const [data] = await Promise.all([
          seen.get(symbol) ?? fetch(`/api/stocks/${encodeURIComponent(symbol)}/peek`).then((r) => (r.ok ? r.json() : null)).then((b) => (b?.data as Peek) ?? null).catch(() => null),
          new Promise((go) => setTimeout(go, 240)),
        ]);
        if (!data || over !== link || !link.isConnected) return;
        seen.set(symbol, data);
        const r = link.getBoundingClientRect(), below = r.bottom + 8;
        setOpen({ symbol, data, left: Math.max(8, Math.min(window.innerWidth - WIDE - 8, Math.min(e.clientX - 40, r.right - 60))), top: below + TALL < window.innerHeight ? below : Math.max(8, r.top - TALL - 8) });
      }, 140);
    };
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) shut(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") shut(); };
    document.addEventListener("pointerover", enter);
    document.addEventListener("pointerdown", press);
    window.addEventListener("scroll", shut, { passive: true });
    document.addEventListener("keydown", key);
    return () => { clearTimeout(wait); document.removeEventListener("pointerover", enter); document.removeEventListener("pointerdown", press); window.removeEventListener("scroll", shut); document.removeEventListener("keydown", key); };
  }, []);

  if (!open) return null;
  const { symbol, data: d } = open, s = encodeURIComponent(symbol);
  const lo = Math.min(...d.line), span = Math.max(...d.line) - lo || 1;
  // The same links are on the page it opens over, so a screen reader or the Tab key loses nothing.
  return (
    <div ref={box} aria-hidden key={symbol} className="sheet-in fixed z-[60] rounded-xl border border-border bg-card p-4 shadow-[var(--e-4)]" style={{ left: open.left, top: open.top, width: WIDE }}>
      <div className="flex items-center gap-3">
        <StockLogo symbol={symbol} size="sm" />
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{d.name}</div><div className="truncate text-xs t-muted">{d.sector}</div></div>
        <div className="text-right text-sm tabular-nums"><div className="font-semibold">{d.price !== null && formatINR(d.price)}</div>{d.day !== null && <div className={cn("text-xs font-medium", colour(d.day))}>{formatPct(d.day)}</div>}</div>
      </div>
      {d.line.length > 2 && (
        <div className="mt-3 rounded-lg bg-bg-2 px-3 py-2">
          <svg viewBox="0 0 256 56" className="h-14 w-full"><path d={d.line.map((v, i) => `${i ? "L" : "M"}${(2 + (i / (d.line.length - 1)) * 252).toFixed(1)} ${(53 - ((v - lo) / span) * 50).toFixed(1)}`).join("")} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={cn("line-in", (d.year ?? d.line.at(-1)! - d.line[0]) >= 0 ? "stroke-accent" : "stroke-danger")} /></svg>
          <div className="mt-1 flex justify-between text-xs t-muted"><span>Past year</span>{d.year !== null && <span className={cn("font-medium tabular-nums", colour(d.year))}>{formatPct(d.year)}</span>}</div>
        </div>
      )}
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <Fact name="Profit growth" value={d.profit === null ? "—" : Math.abs(d.profit) > 500 ? "Over 500%" : `${Math.round(d.profit)}%`} />
        <Fact name="ROE" value={d.roe === null ? "—" : `${d.roe.toFixed(d.roe < 10 ? 1 : 0)}%`} />
        <Fact name="P/E" value={d.pe === null || d.pe <= 0 ? "—" : d.pe.toFixed(1)} />
      </dl>
      <p className="mt-2.5 truncate text-xs t-mid">{d.lists.length ? `On ${d.lists.length} ${d.lists.length === 1 ? "list" : "lists"}: ${d.lists.join(", ")}` : "On none of our lists today"}{d.warnings > 0 && <span className="text-warning"> · {d.warnings} to check</span>}</p>
      <div className="mt-3 flex gap-1.5">
        <Link tabIndex={-1} href={`/stock/${s}`} prefetch={false} className="btn-brand flex-1 !px-2">Open</Link>
        <Link tabIndex={-1} href={`/stock/${s}#peers`} prefetch={false} className="btn-ghost flex-1 !px-2">Peers</Link>
        <Link tabIndex={-1} href={`/alerts?symbol=${s}`} prefetch={false} className="btn-ghost flex-1 !px-2">Alert</Link>
      </div>
    </div>
  );
}

const Fact = ({ name, value }: { name: string; value: string }) => <div><dt className="t-muted">{name}</dt><dd className="mt-0.5 text-sm font-semibold tabular-nums">{value}</dd></div>;
