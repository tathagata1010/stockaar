import type { JobId } from "@/components/nav-items";
import { cn } from "@/lib/utils";

type Dot = [x: number, y: number, strength?: number];
const grid = (cols: number, rows: number, x: number, y: number, step: number, strength = 1): Dot[] => Array.from({ length: cols * rows }, (_, i) => [x + (i % cols) * step, y + Math.floor(i / cols) * step, strength]);
/** A row as long as it is told, like a line of words. */
const line = (n: number, y: number, strength = 1): Dot[] => Array.from({ length: n }, (_, i) => [4 + i * 7, y, strength]);

/** What each job looks like in dots, and the one dot that does something. */
const ART: Record<JobId, { dots: Dot[]; one: Dot }> = {
  // A price that climbs.
  market: { dots: [26, 20, 24, 15, 19, 11].flatMap((y, i): Dot[] => [[4 + i * 8, y], ...[1, 2, 3].flatMap((k): Dot[] => (y + k * 7 <= 33 ? [[4 + i * 8, y + k * 7, 0.25]] : []))]).concat([[52, 13, 0.25], [52, 20, 0.25], [52, 27, 0.25]]), one: [52, 5] },
  // Blocks of a map, the large ones first.
  sectors: { dots: [...grid(3, 4, 5, 5, 7.5), ...grid(3, 2, 31, 5, 7.5, 0.55).filter(([x, y]) => !(x > 45 && y < 6)), ...grid(3, 2, 31, 20, 7.5, 0.25)], one: [46, 5] },
  // One out of many.
  find: { dots: grid(7, 4, 5, 6, 7.5, 0.3).filter(([x, y]) => !(x === 35 && y === 13.5)), one: [35, 13.5] },
  // Lines on a page, still being written.
  read: { dots: [...line(7, 6), ...line(5, 14, 0.55), ...line(6, 22, 0.55), ...line(3, 30, 0.55)], one: [25, 30] },
  // Two things side by side.
  check: { dots: [...grid(3, 2, 7, 21, 7.5, 0.35), ...grid(3, 3, 34, 13.5, 7.5)], one: [41.5, 5] },
  // A heap that something is added to.
  funds: { dots: [5, 4, 3].flatMap((n, r): Dot[] => Array.from({ length: n }, (_, i) => [28 - (n - 1) * 4 + i * 8, 31 - r * 7.5, 1 - r * 0.25])), one: [28, 8] },
  // Steps up.
  plan: { dots: [1, 2, 3, 4].flatMap((h, c): Dot[] => Array.from({ length: h }, (_, k) => [10 + c * 11, 32 - k * 7, k === h - 1 ? 1 : 0.3])), one: [43, 4] },
  // A question, and its point.
  learn: { dots: [[22, 7], [28, 4], [34, 7], [36, 13], [32, 18.5], [28, 23]], one: [28, 32] },
};

/** A job drawn in dots. They gather when it comes up, then one of them gets to work. */
export function JobDots({ job, className }: { job: JobId; className?: string }) {
  const { dots, one: [x, y] } = ART[job], n = dots.length, thick = job === "learn" ? 3.1 : 2.7;
  return (
    <svg aria-hidden viewBox="0 0 56 36" className={cn("job-dots", className)}>
      {dots.map(([cx, cy, s = 1], i) => <circle key={i} cx={cx} cy={cy} r={thick} fillOpacity={s} style={{ ["--x" as string]: `${28 - cx}px`, ["--y" as string]: `${18 - cy}px`, ["--i" as string]: i / n }} />)}
      <g className={`job-one is-${job}`}>
        <circle cx={x} cy={y} r={job === "find" ? 3.6 : 3.2} className="is-mark" style={{ ["--x" as string]: `${28 - x}px`, ["--y" as string]: `${18 - y}px`, ["--i" as string]: 1 }} />
      </g>
      {job === "find" && <circle cx={x} cy={y} r="7" className="job-lens" />}
    </svg>
  );
}
