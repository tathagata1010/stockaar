import { cn } from "@/lib/utils";

/** Where the most options are held around today's level: puts to the left, calls to the right, the index in between. */
export function Strikes({ name, at, rows, lo, hi }: { name: string; at: number; rows: [strike: number, calls: number, puts: number][]; lo: number; hi: number }) {
  // About a dozen steps fit a phone, so nearby strikes are added together.
  const near = rows.filter((r) => Math.abs(r[0] / at - 1) <= 0.045), gap = Math.max(...near.map((r) => r[0])) - Math.min(...near.map((r) => r[0])), step = [50, 100, 200, 250, 500, 1000].find((s) => gap / s <= 12) ?? 1000;
  const steps = new Map<number, [number, number]>();
  for (const [k, c, p] of near) { const b = Math.round(k / step) * step, had = steps.get(b) ?? [0, 0]; steps.set(b, [had[0] + c, had[1] + p]); }
  const list = [...steps].sort((a, b) => b[0] - a[0]), most = Math.max(1, ...list.flatMap(([, v]) => v)), under = list.findIndex(([k]) => k < at), num = (n: number) => n.toLocaleString("en-IN");
  return (
    <div role="img" aria-label={`${name} is at ${num(Math.round(at))}. Above it the most calls are held at ${num(hi)}, and below it the most puts at ${num(lo)}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_64px_minmax(0,1fr)] gap-2 text-xs t-muted"><span className="text-right">Puts</span><span /><span>Calls</span></div>
      <ul className="mt-1">
        {list.map(([k, [c, p]], i) => (
          <li key={k}>
            {i === under && <p className="my-1 flex items-center gap-2 text-sm font-semibold tabular-nums"><span aria-hidden className="h-px flex-1 bg-mark" />{name} {num(Math.round(at))}<span aria-hidden className="h-px flex-1 bg-mark" /></p>}
            <div className="grid h-7 grid-cols-[minmax(0,1fr)_64px_minmax(0,1fr)] items-center gap-2">
              <span className="flex justify-end"><span className={cn("bar-in from-right block h-4 rounded-l", k === Math.round(lo / step) * step ? "bg-d3" : "bg-d3/40")} style={{ width: `${(p / most) * 100}%`, ["--i" as string]: i }} /></span>
              <span className={cn("text-center text-sm tabular-nums", (k === Math.round(lo / step) * step || k === Math.round(hi / step) * step) ? "font-semibold" : "t-mid")}>{num(k)}</span>
              <span><span className={cn("bar-in block h-4 rounded-r", k === Math.round(hi / step) * step ? "bg-d1" : "bg-d1/40")} style={{ width: `${(c / most) * 100}%`, ["--i" as string]: i }} /></span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
