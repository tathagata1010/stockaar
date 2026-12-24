import { cn, formatPct } from "@/lib/utils";

// The only way a change, score or signal is drawn anywhere in the app.

export const SIGNAL_STYLES: Record<string, string> = {
  POSITIVE: "text-accent",
  NEUTRAL: "text-muted",
  CAUTION: "text-warning",
};
const SIGNAL_TEXT: Record<string, string> = { POSITIVE: "Positive", NEUTRAL: "Neutral", CAUTION: "Caution" };

export function Delta({ value, className }: { value: number | null | undefined; className?: string }) {
  if (value == null || !Number.isFinite(value)) return <span className="text-muted">—</span>;
  return (
    <span className={cn("tabular-nums", value > 0 ? "text-accent" : value < 0 ? "text-danger" : "text-muted", className)}>
      {formatPct(value)}
    </span>
  );
}

/** Growth from a base near zero runs to thousands of percent and tells nobody anything. */
const MAX_GROWTH = 1000;
export const growthText = (pct: number) => (pct > MAX_GROWTH ? "Over 1,000%" : formatPct(pct));

export function Growth({ value }: { value: number | null | undefined }) {
  if (value == null || value <= MAX_GROWTH) return <Delta value={value} />;
  return <span className="t-mid" title="Last year's figure was close to zero, so the percentage means little">{growthText(value)}</span>;
}

export function PctBadge({ pct, size = "sm" }: { pct: number | null | undefined; size?: "xs" | "sm" }) {
  return <Delta value={pct} className={size === "xs" ? "text-xs" : undefined} />;
}

export function ScorePill({ score }: { score: number | null | undefined }) {
  if (score == null || !Number.isFinite(score)) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-2 tabular-nums">
      <span aria-hidden className="h-1 w-10 overflow-hidden rounded-full bg-border">
        <span className="bar-in block h-full bg-brand" style={{ width: `${Math.max(0, Math.min(100, score))}%` }} />
      </span>
      {score}
    </span>
  );
}

export function SignalChip({ signal }: { signal: string | null | undefined }) {
  if (!signal) return <span className="text-muted">—</span>;
  return <span className={SIGNAL_STYLES[signal]}>{SIGNAL_TEXT[signal] ?? signal}</span>;
}
