import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StockLogo } from "@/components/StockLogo";
import { Faces } from "@/components/ui/Visuals";
import type { DeskRow } from "@/lib/desk";
import { cn, formatPct } from "@/lib/utils";

function Line({ v }: { v: number[] }) {
  const lo = Math.min(...v), span = Math.max(...v) - lo || 1;
  return <svg aria-hidden viewBox="0 0 64 24" className="h-6 w-16 shrink-0"><path d={v.map((y, i) => `${i ? "L" : "M"}${(2 + (i / (v.length - 1)) * 60).toFixed(1)} ${(21 - ((y - lo) / span) * 18).toFixed(1)}`).join("")} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="line-in stroke-d1" /></svg>;
}

/** A few live lines from a tool, each one a link. */
export function DeskRows({ rows, onGo }: { rows: DeskRow[]; onGo?: () => void }) {
  return (
    <ul className="divide-y divide-hairline">
      {rows.map((r) => (
        <li key={r.href + r.label}>
          <Link href={r.href} prefetch={false} onClick={onGo} className="group flex min-h-12 items-center gap-3 py-2">
            {r.symbol && <StockLogo symbol={r.symbol} size="sm" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium group-hover:underline">{r.label}</span>
              {r.note && <span className="block truncate text-xs t-muted">{r.note}</span>}
            </span>
            {r.faces && <Faces symbols={r.faces} className="shrink-0 max-[359px]:hidden" />}
            {r.line && r.line.length > 2 && <Line v={r.line} />}
            {r.since && <span className="shrink-0 rounded-full bg-mark/15 px-2 py-0.5 text-xs font-medium tabular-nums">{r.since}</span>}
            {r.move !== undefined ? <span className={cn("shrink-0 text-sm font-medium tabular-nums", r.move >= 0 ? "text-accent" : "text-danger")}>{r.move > 1000 ? "Over 1,000%" : formatPct(r.move)}</span>
              : r.value ? <span className="shrink-0 text-sm font-medium tabular-nums">{r.value}</span>
              : <ChevronRight aria-hidden className="h-4 w-4 shrink-0 t-muted" />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
