import { cn } from "@/lib/utils";
import { MIN_CASES, verdict, type ScanRecord, type TrackRecord as Record_ } from "@/lib/track-record";

const month = (t: number) => new Date(t).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** What happened next, for a scan whose rule can be replayed on past prices. */
export function TrackRecord({ id, record, priceRule }: { id: string; record: Record_; priceRule: boolean }) {
  const r = record.scans[id];
  if (!priceRule) {
    return (
      <Shell>
        <p className="text-sm t-mid">
          This scan reads company figures, and we do not hold past figures as they stood on each day. So we cannot say how it has done, and we will not guess.
        </p>
      </Shell>
    );
  }
  if (!r || !record.any) {
    return <Shell><p className="text-sm t-mid">Fewer than {MIN_CASES} past cases. That is too few to say anything useful.</p></Shell>;
  }
  return (
    <Shell>
      <p className="max-w-2xl text-sm">{verdict(r, record.any)}</p>
      <div className="mt-4 grid gap-x-12 gap-y-6 md:grid-cols-2">
        <div>
          <h3 className="t-label">How often it beat the Nifty over the next month</h3>
          <div className="mt-2 space-y-2">
            <Bar label="This scan" value={r.beat} strong />
            <Bar label="Any stock" value={record.any.beat} />
          </div>
        </div>
        <div>
          <h3 className="t-label">What the next month looked like</h3>
          <Range r={r} any={record.any} />
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer t-mid underline-offset-4 hover:underline">How this was worked out</summary>
        <p className="mt-2 max-w-3xl leading-relaxed t-muted">
          We applied the same rule every fifth session from {month(record.from)} to {month(record.to)} and followed each stock that passed for 21 sessions. That gave {r.n.toLocaleString("en-IN")} cases.
          Returns leave out dividends, brokerage and tax. The list of companies is today&apos;s, so ones that dropped out are missing, which flatters every figure here, including &ldquo;any stock&rdquo;. Nearby weeks overlap. One year is a short test, and the next one can differ.
        </p>
      </details>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section aria-labelledby="record" className="mb-8 card p-5">
      <h2 id="record" className="t-h2">What happened next</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Bar({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[72px_1fr_40px] items-center gap-3 text-sm">
      <span className={strong ? "font-medium" : "t-muted"}>{label}</span>
      <span aria-hidden className="relative h-3 bg-bg-2">
        <span className={cn("bar-in", strong ? "block h-full bg-brand" : "block h-full bg-border-strong")} style={{ width: `${value}%` }} />
        <span className="absolute inset-y-0 left-1/2 w-px bg-muted" />
      </span>
      <span className="text-right font-medium tabular-nums">{value}%</span>
    </div>
  );
}

const signed = (n: number) => `${n > 0 ? "+" : ""}${n}%`;

function Range({ r, any }: { r: ScanRecord; any: ScanRecord }) {
  const lo = Math.min(r.low, any.low, 0);
  const hi = Math.max(r.high, any.high, 0);
  const at = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
  return (
    <div>
      {([["This scan", r, true], ["Any stock", any, false]] as const).map(([label, x, strong]) => (
        <div key={label} className="mt-2 grid grid-cols-[72px_1fr] items-center gap-3 text-sm">
          <span className={strong ? "font-medium" : "t-muted"}>{label}</span>
          <span role="img" aria-label={`${label}: middle result ${signed(x.median)}, usually between ${signed(x.low)} and ${signed(x.high)}`} className="relative h-5">
            <span className="absolute inset-y-0 w-px bg-border-strong" style={{ left: `${at(0)}%` }} />
            <span className={cn("bar-in", strong ? "absolute top-2 h-1 bg-brand" : "absolute top-2 h-1 bg-border-strong")} style={{ left: `${at(x.low)}%`, width: `${at(x.high) - at(x.low)}%` }} />
            <span className="slide-in absolute top-0.5 h-4 w-1 bg-fg" style={{ left: `calc(${at(x.median)}% - 2px)` }} />
          </span>
        </div>
      ))}
      <p className="mt-2 text-sm t-muted">
        Middle result {signed(r.median)}. One in ten did worse than {signed(r.low)}, and one in ten did better than {signed(r.high)}.
      </p>
    </div>
  );
}
