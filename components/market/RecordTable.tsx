import type { Record_ } from "@/lib/index-days";
import { cn } from "@/lib/utils";

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}%`;

/** What followed each kind of reading, always beside what followed any reading at all. */
export function RecordTable({ rows, any, kind, share, unit = "readings", anyLabel = "Any week" }: {
  rows: { id: string; label: string; record: Record_ | null | undefined; now?: boolean }[];
  any: Record_ | null;
  /** Heading of the first column. */
  kind: string;
  /** What the share counts, such as "Times the market rose". */
  share: string;
  unit?: string;
  anyLabel?: string;
}) {
  const all = [...rows, { id: "any", label: anyLabel, record: any, now: false }];
  const lo = Math.min(0, ...all.flatMap((r) => (r.record ? [r.record.low] : []))), hi = Math.max(0, ...all.flatMap((r) => (r.record ? [r.record.high] : [])));
  const at = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
  return (
    <div className="card overflow-x-auto">
      <table className="data-table">
        <thead><tr><th scope="col">{kind}</th><th scope="col">{share}</th><th scope="col">Middle result</th><th scope="col" className="!text-left">Most results fell between</th><th scope="col">{unit[0].toUpperCase() + unit.slice(1)}</th></tr></thead>
        <tbody>
          {all.map(({ id, label, record: r, now }) => (
            <tr key={id} className={cn(now && "bg-mark/10", id === "any" && "t-mid")}>
              <td><span className={cn(now && "font-medium")}>{label}</span>{now && <span className="ml-2 chip">Now</span>}</td>
              {r ? (
                <>
                  <td><span className="inline-flex items-center gap-2"><span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-bg-2"><span className={cn("bar-in block h-full", id === "any" ? "bg-border-strong" : "bg-brand")} style={{ width: `${r.up}%` }} /></span>{r.up}%</span></td>
                  <td>{signed(r.median)}</td>
                  <td className="!text-left">
                    <span className="flex items-center gap-3">
                      <span aria-hidden className="relative h-4 w-36 shrink-0">
                        <span className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${at(0)}%` }} />
                        <span className={cn("bar-in absolute top-1.5 h-1 rounded-full", id === "any" ? "bg-border-strong" : "bg-brand/50")} style={{ left: `${at(r.low)}%`, width: `${at(r.high) - at(r.low)}%` }} />
                        <span className="absolute top-0.5 h-3 w-1 rounded-full bg-fg" style={{ left: `calc(${at(r.median)}% - 2px)` }} />
                      </span>
                      <span className="t-mid">{signed(r.low)} and {signed(r.high)}</span>
                    </span>
                  </td>
                  <td>{r.n.toLocaleString("en-IN")}</td>
                </>
              ) : <td colSpan={4} className="t-muted">Too few to say anything useful</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
