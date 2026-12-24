// Small drawings that put one figure among others: ratio tiles, two bars side by side, bars that
// grow left or right from the middle, and a range with a marker.
import { cn } from "@/lib/utils";

const FADE = ["opacity-20", "opacity-[0.32]", "opacity-[0.45]", "opacity-60"];

/** One ratio: today's figure large, where it started, and a bar a year that darkens towards now. */
export function RatioTile({ name, values, labels, format, help }: { name: string; values: (number | undefined)[]; labels: string[]; format: (v: number) => string; help?: string }) {
  const known = values.flatMap((v, i) => (v !== undefined && Number.isFinite(v) ? [{ v, l: labels[i] }] : []));
  if (known.length < 2) return null;
  const now = known.at(-1)!, first = known[0], top = Math.max(...known.map((k) => Math.abs(k.v)), 1e-9), loss = known.some((k) => k.v < 0);
  return (
    <div className="rounded-lg border border-hairline bg-card-2 p-3" title={help}>
      <div className="text-xs t-muted">{name}</div>
      <div className={cn("mt-1 text-xl font-semibold tabular-nums leading-6", now.v < 0 && "text-danger")}>{format(now.v)}</div>
      <div className="t-caption tabular-nums">{now.l} · {format(first.v)} in {first.l}</div>
      <div aria-hidden className={cn("mt-2 flex gap-1", loss ? "h-10" : "h-8")}>
        {known.map((k, i) => {
          const h = Math.max(4, (Math.abs(k.v) / top) * (loss ? 50 : 100));
          return <span key={k.l} title={`${k.l}: ${format(k.v)}`} className="relative flex-1"><span className={cn("col-in absolute inset-x-0 rounded-[3px]", k.v < 0 ? "from-top bg-danger" : "bg-d1", i < known.length - 1 && FADE[Math.max(0, FADE.length - (known.length - 1) + i)])} style={{ ["--i" as string]: i, height: `${h}%`, ...(loss ? (k.v < 0 ? { top: "50%" } : { bottom: "50%" }) : { bottom: 0 }) }} /></span>;
        })}
      </div>
    </div>
  );
}

const quantile = (s: number[], q: number) => { const at = (s.length - 1) * q, i = Math.floor(at); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (at - i); };

/** The one in the middle of a group. */
export const middleOf = (values: number[]) => quantile([...values].sort((a, b) => a - b), 0.5);

/**
 * This company and a typical rival as two bars from one starting line. A loss or a fall runs
 * left from that line, in red. Nothing to decode: the longer bar is the bigger figure.
 */
export function PairBars({ mine, typical, format, top, compact = false }: { mine: number; typical: number; format: (v: number) => string; /** The figure a full bar stands for, when there is a natural one (100 of 100). */ top?: number; compact?: boolean }) {
  const lo = Math.min(0, mine, typical), hi = Math.max(0, top ?? 0, mine, typical), span = hi - lo || 1, zero = (-lo / span) * 100;
  const rows = [{ name: "This company", v: mine, tone: "bg-d1" }, { name: "Typical rival", v: typical, tone: "bg-border-strong" }];
  return (
    <span className={cn("grid items-center gap-x-3", compact ? "grid-cols-[auto_1fr_auto] gap-y-1 text-xs" : "grid-cols-[auto_1fr_auto] gap-y-2 text-sm")}>
      {rows.map((r, i) => (
        <span key={r.name} className="contents">
          <span className={i ? "t-muted" : "font-medium"}>{r.name}</span>
          <span aria-hidden className={cn("relative block", compact ? "h-2" : "h-3")}>
            {lo < 0 && <span className="absolute -inset-y-1 w-px bg-border-strong" style={{ left: `${zero}%` }} />}
            <span className={cn("bar-in absolute inset-y-0", r.v < 0 ? "from-right rounded-l-full bg-danger" : cn("rounded-r-full", r.tone), lo === 0 && "rounded-l-[3px]")} style={r.v < 0 ? { right: `${100 - zero}%`, width: `${(-r.v / span) * 100}%` } : { left: `${zero}%`, width: `${Math.max(1, (r.v / span) * 100)}%` }} />
          </span>
          <span className={cn("text-right tabular-nums", i ? "t-muted" : "font-semibold")}>{format(r.v)}</span>
        </span>
      ))}
    </span>
  );
}

/** Who gained and who lost, as bars from a middle line. Blue for more, clay for less: owners changing is neither good nor bad. */
export function ChangeBars({ rows, format }: { rows: { name: string; value: number }[]; format: (v: number) => string }) {
  const top = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.name}>
          <span className="flex justify-between gap-3 text-sm"><span className="truncate">{r.name}</span><span className="font-medium tabular-nums">{format(r.value)}</span></span>
          <span aria-hidden className="relative mt-1 block h-2 rounded bg-bg-2">
            <span className="absolute inset-y-[-2px] left-1/2 w-px bg-border-strong" />
            <span className={cn("bar-in absolute inset-y-0", r.value >= 0 ? "rounded-r bg-d1" : "from-right rounded-l bg-d2")} style={{ [r.value >= 0 ? "left" : "right"]: "50%", width: `${(Math.abs(r.value) / top) * 50}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Where today's figure sits between the lowest and highest, with a tick at the usual one. */
export function RangeMark({ low, high, now, usual, format, names = ["Lowest", "Usual", "Highest"] }: { low: number; high: number; now: number; usual?: number; format: (v: number) => string; names?: [string, string, string] }) {
  const lo = Math.min(low, now), hi = Math.max(high, now), x = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
  return (
    <div role="img" aria-label={`${format(now)}, between ${format(low)} and ${format(high)}`}>
      <div className="relative h-4">
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-bg-2" />
        <span className="bar-in absolute left-0 top-[5px] h-1.5 rounded-full bg-d1/35" style={{ width: `${x(now)}%` }} />
        {usual !== undefined && <span className="absolute top-0 h-4 w-0.5 -translate-x-1/2 bg-fg/60" style={{ left: `${x(usual)}%` }} />}
        <span className="slide-in absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mark ring-2 ring-card" style={{ left: `${Math.max(1, Math.min(99, x(now)))}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-2 text-xs t-muted tabular-nums">
        <span><i className="not-italic max-sm:hidden">{names[0]} </i>{format(low)}</span>{usual !== undefined && <span>{names[1]} {format(usual)}</span>}<span><i className="not-italic max-sm:hidden">{names[2]} </i>{format(high)}</span>
      </div>
    </div>
  );
}
