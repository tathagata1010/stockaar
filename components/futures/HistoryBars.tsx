import type { FundDay } from "@/lib/futures";
import { cn } from "@/lib/utils";

/** Net buying each day, foreign funds above and Indian funds below, on one scale. */
export function HistoryBars({ days }: { days: FundDay[] }) {
  const rows = [{ name: "Foreign funds", net: days.map((d) => d.fii[0] - d.fii[1]), tone: "bg-d1" }, { name: "Indian funds", net: days.map((d) => d.dii[0] - d.dii[1]), tone: "bg-d3" }], most = Math.max(1, ...rows.flatMap((r) => r.net.map(Math.abs)));
  return (
    <div className="grid gap-4">
      {rows.map((r) => (
        <div key={r.name}>
          <p className="text-sm font-medium">{r.name}</p>
          <div role="img" aria-label={`${r.name}: ${r.net.map((v, i) => `${days[i].day} ${Math.round(v)}`).join(", ")}`} className="mt-1 flex h-20 gap-1">
            {r.net.map((v, i) => <span key={days[i].day} className="relative flex-1 border-t-0"><span className="absolute inset-x-0 top-1/2 border-t border-hairline" /><span className={cn("absolute inset-x-0", r.tone, v >= 0 ? "col-in bottom-1/2 rounded-t-sm" : "col-in from-top top-1/2 rounded-b-sm opacity-50")} style={{ height: `${(Math.abs(v) / most) * 50}%`, ["--i" as string]: i }} /></span>)}
          </div>
        </div>
      ))}
    </div>
  );
}
