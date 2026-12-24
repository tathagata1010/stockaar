import { bandOf, MOOD_BANDS } from "@/lib/index-days";
import { cn } from "@/lib/utils";

/** Fear to greed runs clay to sea through grey, so it is never read as price up or down. */
const FILL = ["fill-[rgb(var(--t-clay))]", "fill-[rgb(var(--t-clay)/0.45)]", "fill-border-strong", "fill-[rgb(var(--t-sea)/0.45)]", "fill-[rgb(var(--t-sea))]"];
export const MOOD_DOT: Record<string, string> = Object.fromEntries(MOOD_BANDS.map((b, i) => [b.id, FILL[i].replace(/^fill-/, "bg-")]));

const R = 100, r = 74, CX = 120, CY = 116;
const point = (radius: number, share: number) => { const a = Math.PI * (1 - share); return `${(CX + radius * Math.cos(a)).toFixed(2)} ${(CY - radius * Math.sin(a)).toFixed(2)}`; };
const arc = (a: number, b: number) => `M${point(R, a)}A${R} ${R} 0 0 1 ${point(R, b)}L${point(r, b)}A${r} ${r} 0 0 0 ${point(r, a)}Z`;

export function MoodGauge({ score, was, className }: { score: number; /** The score a month ago, drawn as a small mark. */ was?: number | null; className?: string }) {
  const band = bandOf(score);
  const angle = (score / 100) * 180 - 90;
  return (
    <svg viewBox="0 0 240 150" role="img" aria-label={`Market mood ${score} out of 100: ${band.name}`} className={cn("w-full max-w-[320px]", className)}>
      {MOOD_BANDS.map((b, i) => <path key={b.id} d={arc(i / 5 + 0.006, (i + 1) / 5 - 0.006)} className={cn("dot-in", FILL[i], b.id !== band.id && "opacity-40")} style={{ animationDelay: `${i * 90}ms` }} />)}
      {was != null && <circle cx={point(R + 9, was / 100).split(" ")[0]} cy={point(R + 9, was / 100).split(" ")[1]} r={3.5} className="fill-muted"><title>{`A month ago: ${was}`}</title></circle>}
      <g className="needle-in" style={{ transformOrigin: `${CX}px ${CY}px`, ["--from" as string]: `${-angle - 90}deg` }}><g transform={`rotate(${angle} ${CX} ${CY})`}><path d={`M${CX - 3.5} ${CY - 58}L${CX} ${CY - 70}L${CX + 3.5} ${CY - 58}Z`} className="fill-fg" /></g></g>
      <text x={CX} y={CY - 12} textAnchor="middle" className="fill-fg text-[40px] font-semibold tabular-nums">{score}</text>
      <text x={CX} y={CY + 10} textAnchor="middle" className="fill-fg text-[14px] font-medium">{band.name}</text>
      <text x={CX - (R + r) / 2} y={CY + 16} textAnchor="middle" className="fill-muted text-[11px]">Fear</text>
      <text x={CX + (R + r) / 2} y={CY + 16} textAnchor="middle" className="fill-muted text-[11px]">Greed</text>
    </svg>
  );
}
