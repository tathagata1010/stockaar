// The small drawings lists are made of, so every page says the same thing the same way.
// Green and red mean a price or a figure went up or down. Blue means "how many".
import Link from "next/link";
import { StockLogo } from "@/components/StockLogo";
import { growthText } from "@/components/ui/StockCells";
import { cn, formatPct } from "@/lib/utils";

const colour = (v: number) => (v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");

/** One figure with what it counts. A link when there is a list behind it. */
export function StatTile({ value, label, note, href, art, className }: { value: React.ReactNode; label: string; note?: React.ReactNode; href?: string; art?: React.ReactNode; className?: string }) {
  const body = (
    <>
      {art && <span aria-hidden className="mb-3 block">{art}</span>}
      <span className="num-in block text-2xl font-semibold tabular-nums">{value}</span>
      <span className="mt-0.5 block text-sm font-medium">{label}</span>
      {note && <span className="mt-0.5 block text-xs leading-snug t-muted">{note}</span>}
    </>
  );
  return href ? <Link href={href} className={cn("card block p-4", className)}>{body}</Link> : <div className={cn("card p-4", className)}>{body}</div>;
}

/** A bar from the middle: right and green for a rise, left and red for a fall. */
export function MoveBar({ value, most, className }: { value: number; most: number; className?: string }) {
  const size = Math.max(1.5, Math.min(50, (Math.abs(value) / (most || 1)) * 50));
  return (
    <span aria-hidden className={cn("relative block h-2 min-w-16 rounded-full bg-bg-2", className)}>
      <span className={cn("bar-in absolute inset-y-0", value >= 0 ? "left-1/2 rounded-r-full bg-accent" : "from-right right-1/2 rounded-l-full bg-danger")} style={{ width: `${size}%` }} />
      <span className="absolute -inset-y-0.5 left-1/2 w-px bg-border-strong" />
    </span>
  );
}

export type MoveItem = { label: string; href: string; move: number; symbol?: string; note?: string };
/** Names with their moves drawn to one scale. */
export function MoveList({ items, className }: { items: MoveItem[]; className?: string }) {
  const most = Math.max(...items.map((i) => Math.abs(i.move)), 0.01);
  return (
    <ul className={cn("divide-y divide-hairline", className)}>
      {items.map((i) => (
        <li key={i.href + i.label}>
          <Link prefetch={false} href={i.href} className="group flex min-h-11 items-center gap-3 py-2 text-sm">
            {i.symbol && <StockLogo symbol={i.symbol} size="xs" />}
            <span className="min-w-0 flex-1"><span className="block truncate font-medium group-hover:underline">{i.label}</span>{i.note && <span className="block truncate text-xs t-muted">{i.note}</span>}</span>
            <MoveBar value={i.move} most={most} className="w-20 shrink-0 sm:w-28" />
            <span className={cn("w-[68px] shrink-0 text-right font-medium tabular-nums", colour(i.move))}>{formatPct(i.move)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** How many of each kind. Each row can open the list behind it. */
export function CountBars({ rows, format = String, most }: { rows: { label: string; count: number; href?: string; faint?: boolean }[]; format?: (n: number) => string; most?: number }) {
  const top = most ?? Math.max(...rows.map((r) => r.count), 1);
  return (
    <ul className="space-y-1">
      {rows.map((r) => {
        const body = (
          <>
            <span className="truncate t-mid">{r.label}</span>
            <span aria-hidden className="h-2 rounded-full bg-bg-2"><span className={cn("bar-in block h-full rounded-full", r.faint ? "bg-border-strong" : "bg-d1")} style={{ width: `${r.count ? Math.max(2, (r.count / top) * 100) : 0}%` }} /></span>
            <span className="text-right font-medium tabular-nums">{format(r.count)}</span>
          </>
        );
        const cls = "grid min-h-9 max-sm:min-h-11 grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_44px] items-center gap-3 rounded-md px-1.5 text-sm";
        return <li key={r.label}>{r.href ? <Link href={r.href} className={cn(cls, "hover:bg-bg-2")}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
      })}
    </ul>
  );
}

/** A whole split into its parts, with the count of each beneath. */
export function SplitBar({ parts, className }: { parts: { label: string; count: number; tone: string }[]; className?: string }) {
  const total = parts.reduce((s, p) => s + p.count, 0) || 1;
  return (
    <figure className={className}>
      <div aria-hidden className="bar-in flex h-3 gap-0.5 overflow-hidden rounded-full">{parts.filter((p) => p.count).map((p) => <span key={p.label} className={p.tone} style={{ flexGrow: p.count }} />)}</div>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {parts.map((p) => <span key={p.label} className="inline-flex items-center gap-1.5"><span aria-hidden className={cn("h-2 w-2 rounded-full", p.tone)} /><span className="font-medium tabular-nums">{p.count}</span><span className="t-muted">{p.label}, {Math.round((p.count / total) * 100)}%</span></span>)}
      </figcaption>
    </figure>
  );
}

/** The logos of a few companies, overlapping. */
export function Faces({ symbols, className }: { symbols: string[]; className?: string }) {
  return <span aria-hidden className={cn("flex -space-x-2", className)}>{symbols.map((s) => <span key={s} className="overflow-hidden rounded-full border-2 border-card bg-card"><StockLogo symbol={s} size="xs" /></span>)}</span>;
}

/** Growth with its colour, capped where the percentage stops meaning anything. */
export const GrowthText = ({ value }: { value: number }) => <span className={cn("font-medium tabular-nums", colour(value))}>{growthText(value)}</span>;
