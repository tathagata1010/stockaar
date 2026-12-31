import { gain, type Rush as Group } from "@/lib/ipo-view";
import { cn } from "@/lib/utils";

/** A pair of bars for each group: the first day, and since. Growing from one line, up or down. */
export function Rush({ groups }: { groups: Group[] }) {
  const most = Math.max(...groups.flatMap((g) => [Math.abs(g.one), Math.abs(g.to)]), 1), low = Math.max(0, ...groups.flatMap((g) => [-g.one, -g.to])) / most, high = Math.max(0, ...groups.flatMap((g) => [g.one, g.to])) / most, TALL = 190, zero = (high / (high + low || 1)) * TALL, unit = TALL / (high + low || 1) / most;
  return (
    <figure>
      <div className="flex gap-2 sm:gap-4">
        {groups.map((g, i) => (
          <div key={g.label} className="min-w-0 flex-1 text-center">
            <div aria-hidden className="relative mx-auto my-6 flex max-w-24 justify-center gap-1.5" style={{ height: TALL }}>
              <span className="absolute -inset-x-1 border-t border-border-strong" style={{ top: zero }} />
              {([["one", g.one], ["to", g.to]] as const).map(([k, v]) => (
                <span key={k} className="relative flex-1">
                  <span className={cn("absolute inset-x-0", v >= 0 ? "col-in rounded-t" : "col-in from-top rounded-b", k === "one" ? "bg-border-strong" : v >= 0 ? "bg-accent" : "bg-danger")} style={{ height: Math.max(2, Math.abs(v) * unit), top: v >= 0 ? zero - Math.max(2, v * unit) : zero, ["--i" as string]: i * 2 + (k === "to" ? 4 : 0) }} />
                  <span className={cn("absolute inset-x-[-0.75rem] on-chart tabular-nums", k === "to" ? "font-semibold" : "t-muted")} style={{ top: v >= 0 ? zero - Math.max(2, v * unit) - 18 : zero + Math.abs(v) * unit + 2 }}>{v > 0 ? "+" : v < 0 ? "−" : ""}{Math.abs(Math.round(v))}%</span>
                </span>
              ))}
            </div>
            <p className="text-xs font-medium leading-tight sm:text-sm">{g.label}</p>
            <p className="mt-0.5 text-xs t-muted">{g.n} listings</p>
            <p className="sr-only">The middle one ended its first day at {gain(g.one)} and is at {gain(g.to)} now.</p>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs t-mid"><span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-border-strong" />End of day one</span><span className="inline-flex items-center gap-1.5"><span aria-hidden className="flex overflow-hidden rounded-sm"><span className="h-2.5 w-1.5 bg-accent" /><span className="h-2.5 w-1.5 bg-danger" /></span>Now</span></figcaption>
    </figure>
  );
}
