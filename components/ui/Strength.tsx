import { cn } from "@/lib/utils";

/** The 1 to 99 strength rating, with an arrow when it moved by five or more in a month. */
export function Strength({ value, change }: { value: number | null; change?: number | null }) {
  if (value === null) return <span className="text-muted">—</span>;
  const moved = change != null && Math.abs(change) >= 5;
  return (
    <span className="inline-flex items-center justify-end gap-1.5 tabular-nums">
      {moved && (
        <span className={cn("text-xs", change > 0 ? "text-accent" : "text-danger")} aria-label={`${change > 0 ? "Up" : "Down"} ${Math.abs(change)} in a month`}>
          {change > 0 ? "▲" : "▼"}{Math.abs(change)}
        </span>
      )}
      <span className="w-6 text-right font-medium">{value}</span>
      <span aria-hidden className="h-1.5 w-10 bg-border"><span className="bar-in block h-full bg-brand" style={{ width: `${value}%` }} /></span>
    </span>
  );
}
