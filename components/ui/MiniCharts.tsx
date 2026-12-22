// Small charts that sit under a sentence and show the same figures at a glance. Flat, one
// ink colour with the current value picked out, no legends. Each mark carries its value
// in a <title>, so hovering shows the figure. Green and red are kept for price direction.
import { cn } from "@/lib/utils";

const W = 160;

/** A bar a period, the latest in ink. For "Sales by year". */
export function MiniBars({ values, labels, format, className }: { values: number[]; labels: string[]; format: (v: number) => string; className?: string }) {
  if (values.length < 2) return null;
  const h = 28, gap = 4;
  const w = Math.min(22, (W - gap * (values.length - 1)) / values.length);
  const top = Math.max(...values.map(Math.abs), 1e-9);
  return (
    <figure className={cn("flex items-end gap-2", className)}>
      <svg width={values.length * (w + gap) - gap} height={h} role="img" aria-label={values.map((v, i) => `${labels[i]} ${format(v)}`).join(", ")}>
        {values.map((v, i) => {
          const bh = Math.max(2, (Math.abs(v) / top) * h);
          return (
            <rect key={i} x={i * (w + gap)} y={h - bh} width={w} height={bh} rx={2} className={v < 0 ? "fill-danger" : i === values.length - 1 ? "fill-brand" : "fill-border-strong"}>
              <title>{`${labels[i]}: ${format(v)}`}</title>
            </rect>
          );
        })}
      </svg>
      <figcaption className="whitespace-nowrap pb-0.5 text-xs t-muted">{labels[0]} to {labels.at(-1)}</figcaption>
    </figure>
  );
}

/** Where one value sits among others on a line: grey dots, this one in marigold. For "P/E among peers". */
export function DotStrip({ values, mine, format, caption, className }: { values: number[]; mine: number; format: (v: number) => string; caption?: string; className?: string }) {
  if (values.length < 2) return null;
  const all = [...values, mine];
  const lo = Math.min(...all), hi = Math.max(...all);
  const x = (v: number) => 6 + ((v - lo) / (hi - lo || 1)) * (W - 12);
  return (
    <figure className={cn("flex items-center gap-2", className)}>
      <svg width={W} height={20} role="img" aria-label={`This company ${format(mine)}, others from ${format(lo)} to ${format(hi)}`}>
        <line x1={6} x2={W - 6} y1={10} y2={10} className="stroke-border" strokeWidth={2} strokeLinecap="round" />
        {values.map((v, i) => (
          <circle key={i} cx={x(v)} cy={10} r={4} className="fill-border-strong stroke-card" strokeWidth={2}>
            <title>{format(v)}</title>
          </circle>
        ))}
        <circle cx={x(mine)} cy={10} r={5.5} className="fill-mark stroke-card" strokeWidth={2}>
          <title>{`This company: ${format(mine)}`}</title>
        </circle>
      </svg>
      <figcaption className="whitespace-nowrap text-xs t-muted">{caption ?? `${format(lo)} to ${format(hi)}`}</figcaption>
    </figure>
  );
}

/** A price line over the past year, green if it ended higher, red if lower. */
export function Spark({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 3) return null;
  const h = 28;
  const lo = Math.min(...values), hi = Math.max(...values);
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * W).toFixed(1)},${(h - 2 - ((v - lo) / (hi - lo || 1)) * (h - 4)).toFixed(1)}`).join(" ");
  const up = values.at(-1)! >= values[0];
  const change = (values.at(-1)! / values[0] - 1) * 100;
  return (
    <figure className={cn("flex items-center gap-2", className)}>
      <svg width={W} height={h} role="img" aria-label={`Price over the past year, ${change >= 0 ? "up" : "down"} ${Math.abs(change).toFixed(0)}%`}>
        <polyline points={pts} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={up ? "stroke-accent" : "stroke-danger"} />
      </svg>
      <figcaption className="text-xs t-muted">Past year</figcaption>
    </figure>
  );
}

/** A filled share of a track, with marks where the reading changes. For "debt per ₹100". */
export function Meter({ value, max, ticks = [], format, caption, className }: { value: number; max: number; ticks?: number[]; format: (v: number) => string; caption?: string; className?: string }) {
  const share = Math.max(0, Math.min(1, value / max));
  return (
    <figure className={cn("flex items-center gap-2", className)}>
      <svg width={W} height={12} role="img" aria-label={format(value)}>
        <rect x={0} y={3} width={W} height={6} rx={3} className="fill-bg-2" />
        <rect x={0} y={3} width={Math.max(6, share * W)} height={6} rx={3} className="fill-brand">
          <title>{format(value)}</title>
        </rect>
        {ticks.map((t) => <line key={t} x1={(t / max) * W} x2={(t / max) * W} y1={0} y2={12} className="stroke-border-strong" strokeWidth={1.5} />)}
      </svg>
      <figcaption className="whitespace-nowrap text-xs t-muted">{value > max ? "Off the scale" : caption ?? `0 to ${format(max)}`}</figcaption>
    </figure>
  );
}

/** A few named steps with the current one filled. For management tone, careful to upbeat. */
export function StepScale({ steps, current, className }: { steps: string[]; current: number; className?: string }) {
  return (
    <ol className={cn("flex gap-1", className)} aria-label={`${steps[current]}, on a scale from ${steps[0]} to ${steps.at(-1)}`}>
      {steps.map((s, i) => (
        <li key={s} className={cn("rounded px-1.5 py-0.5 text-[11px] leading-4", i === current ? "bg-brand text-brand-fg" : "bg-bg-2 t-muted")}>{s}</li>
      ))}
    </ol>
  );
}
