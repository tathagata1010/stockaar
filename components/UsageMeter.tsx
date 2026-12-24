import Link from "next/link";
import { cn } from "@/lib/utils";

/** How much of an allowance is used, with the way to use it. Pass Infinity for no limit. */
export function UsageMeter({ label, used, limit, href, action, icon, tint }: { label: string; used: number; limit: number; href: string; action: string; icon: React.ReactNode; tint: string }) {
  const open = !Number.isFinite(limit), pct = open ? 0 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100)), full = !open && used >= limit;
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-center gap-4">
        <span aria-hidden className="icon-tile" style={{ "--tint": tint } as React.CSSProperties}>{icon}</span>
        <div className="min-w-0">
          <p className="text-2xl font-semibold leading-tight tabular-nums">{used}<span className="text-base font-normal t-muted">{open ? "" : ` of ${limit}`}</span></p>
          <p className="text-sm t-mid">{label}</p>
        </div>
      </div>
      {!open && <div aria-hidden className="mt-4 h-2 rounded-full bg-bg-2"><div className={cn("bar-in h-full rounded-full", full ? "bg-warning" : "bg-d1")} style={{ width: `${pct}%` }} /></div>}
      <p className="mt-3 text-sm">{full && <span className="t-mid">That is the limit. Remove one to add another. </span>}<Link href={href} className="font-medium underline underline-offset-4">{action}</Link></p>
    </div>
  );
}
