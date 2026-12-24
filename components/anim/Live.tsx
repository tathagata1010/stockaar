"use client";

import { Roll } from "@/components/anim/Roll";
import { useIndexTick, usePulse, useTick } from "@/lib/live";
import { cn, formatINR, formatPct } from "@/lib/utils";

const colour = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "text-muted");
const level = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
const ist = (at: number, o: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString("en-IN", { ...o, timeZone: "Asia/Kolkata" });
const day = (at: number) => ist(at, { day: "numeric", month: "short" });
/** The time, with the day in front when it is not today. */
const clock = (at: number) => `${day(at) === day(Date.now()) ? "" : `${day(at)}, `}${ist(at, { hour: "numeric", minute: "2-digit" })}`;

/** A company's price, kept current while the page is open. `value` is what the server knew. */
export function LivePrice({ symbol, value, className }: { symbol: string; value: number | null; className?: string }) {
  const v = useTick(symbol)?.[0] ?? value;
  return v === null ? <span className={className}>—</span> : <Roll value={v} text={formatINR(v)} tint className={cn("tabular-nums", className)} />;
}

/** Its move today, the same way. */
export function LiveDelta({ symbol, value, className }: { symbol: string; value: number | null | undefined; className?: string }) {
  const v = useTick(symbol)?.[1] ?? value;
  return v == null || !Number.isFinite(v) ? <span className="text-muted">—</span> : <Roll value={v} text={formatPct(v)} className={cn("tabular-nums", colour(v), className)} />;
}

/** An index's level and its move today. */
export function LiveIndex({ slug, price, pct }: { slug: string; price: number; pct: number }) {
  const [p, m] = useIndexTick(slug) ?? [price, pct];
  return (
    <>
      <Roll value={p} text={level(p)} tint className="text-xl font-semibold tabular-nums" />
      <Roll value={m} text={formatPct(m)} className={cn("text-sm font-medium tabular-nums", colour(m))} />
    </>
  );
}

/** The head of an index's own page. */
export function LiveLevel({ slug, price, pct }: { slug: string; price: number; pct: number }) {
  const [p, m] = useIndexTick(slug) ?? [price, pct], moved = p - p / (1 + m / 100);
  return (
    <p className="flex flex-wrap items-baseline gap-x-3">
      <Roll value={p} text={p.toLocaleString("en-IN", { maximumFractionDigits: 2 })} tint className="text-3xl font-semibold tabular-nums" />
      <span className={cn("font-medium tabular-nums", colour(m))}>{moved > 0 ? "+" : ""}{moved.toFixed(2)} (<Roll value={m} text={formatPct(m)} />)</span>
    </p>
  );
}

/** Where an index stands between its low and high of the year. */
export function LivePlace({ slug, price, low, high }: { slug: string; price: number; low: number; high: number }) {
  const p = useIndexTick(slug)?.[0] ?? price, at = Math.max(0, Math.min(1, (p - low) / (high - low)));
  return <span className="slide-in absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-brand transition-[left] duration-700" style={{ left: `${at * 100}%` }} />;
}

/** How many of the companies we follow are up and down today. */
export function useBreadth(up: number, down: number): { up: number; down: number } {
  const pulse = usePulse();
  if (!pulse) return { up, down };
  const moves = Object.values(pulse.stocks);
  return { up: moves.filter((t) => t[1] > 0).length, down: moves.filter((t) => t[1] < 0).length };
}

export function LiveBreadth({ up: u, down: d }: { up: number; down: number }) {
  const { up, down } = useBreadth(u, d);
  return (
    <>
      <div className="mt-0.5 flex items-baseline gap-2"><Roll value={up} text={String(up)} className="text-xl font-semibold tabular-nums" /><span className="text-sm t-muted">of {up + down} that moved</span></div>
      <div className="bar-in mt-2.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full" title={`${up} up, ${down} down`}>
        <span className="bg-accent transition-[width] duration-700" style={{ width: `${(up / (up + down || 1)) * 100}%` }} />
        <span className="flex-1 bg-danger" />
      </div>
      <div className="mt-1 flex justify-between text-[11px] t-muted"><span>{up} up</span><span>{down} down</span></div>
    </>
  );
}

/** When the prices on the page are from. The dot beats once each time newer ones arrive, and never otherwise. */
export function PricesAt({ children }: { /** What the server knew. */ children: React.ReactNode }) {
  const at = usePulse()?.at;
  if (!at) return <>{children}</>;
  return <span><span key={at} aria-hidden className="beat mr-1.5 align-middle" />Prices of {clock(at)}, up to 15 min late</span>;
}
