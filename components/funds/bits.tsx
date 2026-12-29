import Link from "next/link";
import { KIND } from "@/lib/funds/kinds";
import type { Slim } from "@/lib/funds/slim";
import { cn } from "@/lib/utils";

/** "12.3%" with the colour of its direction. */
export const Pct = ({ v, className, signed = false }: { v: number | null; className?: string; signed?: boolean }) => (v === null ? <span className={cn("t-muted", className)}>–</span> : <span className={cn("tabular-nums", v < 0 ? "text-danger" : "text-accent", className)}>{signed && v > 0 ? "+" : ""}{v.toFixed(1)}%</span>);
/** ₹1,58,889 crore */
export const crore = (v: number | null) => (v === null ? "–" : `₹${Math.round(v).toLocaleString("en-IN")} crore`);
/** Two letters of the house, in place of a logo we have no right to. */
export const mark = (h: string) => { const w = h.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : h.slice(0, 2)).toUpperCase(); };
export const HouseMark = ({ h, className }: { h: string; className?: string }) => <span aria-hidden className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-bg-2 text-xs font-semibold t-mid", className)}>{mark(h)}</span>;

/** One fund in a list. `lead` is the figure it is sorted by. */
export function FundRow({ f, lead, note, top, bar }: { f: Slim; lead: React.ReactNode; note?: string; /** For the bar: the largest value shown. */ top?: number; bar?: number | null }) {
  return (
    <Link href={`/funds/${f.id}`} prefetch={false} className="group flex min-h-14 items-center gap-3 px-1 py-2">
      <HouseMark h={f.h} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-medium leading-snug group-hover:underline">{f.n}</span>
        <span className="block truncate text-xs t-muted">{note ?? KIND[f.k].name}</span>
      </span>
      {bar !== undefined && <span aria-hidden className="hidden h-2 w-24 shrink-0 rounded-full bg-bg-2 sm:block">{bar !== null && <span className={cn("bar-in block h-full rounded-full", bar < 0 ? "bg-danger" : "bg-d1")} style={{ width: `${Math.max(2, Math.min(100, (Math.abs(bar) / (top || 1)) * 100))}%` }} />}</span>}
      <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">{lead}</span>
    </Link>
  );
}

export function FundNote({ day, costsOn }: { day: string; costsOn?: string }) {
  const say = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return <p className="mt-6 max-w-3xl t-caption">Prices, returns and sizes are AMFI&apos;s, for {say(day)}{costsOn ? <>; charges are the total expense ratio, trading costs and taxes included, as of {say(costsOn)}</> : null}. Returns are for the direct plan that pays nothing out, unless it says otherwise. Mutual fund investments are subject to market risks, read all scheme related documents carefully.</p>;
}
