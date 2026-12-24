import type { Valuation } from "@/lib/index-days";
import { cn } from "@/lib/utils";

/** Lowest, usual and highest P/E with today's in marigold. */
export function PlaceBar({ v, wide = false, className }: { v: Pick<Valuation, "low" | "mid" | "high" | "pe">; wide?: boolean; className?: string }) {
  const lo = Math.min(v.low, v.pe), hi = Math.max(v.high, v.pe);
  const at = (n: number) => `${((n - lo) / (hi - lo || 1)) * 100}%`;
  return (
    <span className={cn("block", wide ? "w-full" : "w-48", className)}>
      <span role="img" aria-label={`P/E ${v.pe.toFixed(1)}, between ${lo.toFixed(1)} and ${hi.toFixed(1)}, usually ${v.mid.toFixed(1)}`} className="relative block h-2 rounded-full bg-bg-2">
        <span className="absolute -top-0.5 h-3 w-px bg-muted" style={{ left: at(v.mid) }} />
        <span className="slide-in absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-mark" style={{ left: at(v.pe) }} />
      </span>
      {wide && <span aria-hidden className="relative mt-1.5 flex justify-between text-xs tabular-nums t-muted"><span>{lo.toFixed(1)}</span><span>usual {v.mid.toFixed(1)}</span><span>{hi.toFixed(1)}</span></span>}
    </span>
  );
}
