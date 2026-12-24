import { Panel } from "@/components/ui/Panel";
import type { Fundamentals } from "@/lib/fundamentals";
import type { BrokerReport } from "@/lib/trendlyne-brokers";
import { cn, formatINR } from "@/lib/utils";

/** What brokers published, as one bar from the most positive to the most cautious. */
export function AnalystRatings({ f, reports = [], id }: { f?: Fundamentals | null; reports?: BrokerReport[]; id?: string }) {
  const counts = f?.analystCounts;
  const parts = counts ? [
    { name: "Very positive", n: counts.strongBuy, tone: "bg-d1" }, { name: "Positive", n: counts.buy, tone: "bg-d1/50" }, { name: "Neutral", n: counts.hold, tone: "bg-border-strong" },
    { name: "Cautious", n: counts.sell, tone: "bg-d2/50" }, { name: "Very cautious", n: counts.strongSell, tone: "bg-d2" },
  ] : [];
  const total = parts.reduce((sum, p) => sum + p.n, 0);
  if (total === 0 && reports.length === 0) return null;
  const latestTarget = reports.find((r) => r.target != null)?.target;
  return (
    <Panel id={id} title="Analysts" lead={total ? `${total} analyst${total === 1 ? "" : "s"} follow it. These are their views, not ours.` : "Reports brokers have published. These are their views, not ours."}>
      {total > 0 && (
        <>
          <div aria-hidden className="bar-in flex h-3 gap-0.5 overflow-hidden rounded-full">{parts.filter((p) => p.n > 0).map((p) => <span key={p.name} className={p.tone} style={{ width: `${(p.n / total) * 100}%` }} />)}</div>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
            {parts.map((p) => <li key={p.name} className="flex items-center gap-2"><span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-[3px]", p.tone)} /><span className="flex-1 t-mid">{p.name}</span><span className="font-medium tabular-nums">{p.n}</span></li>)}
          </ul>
        </>
      )}
      {reports.length > 0 && (
        <details className={cn("group", total > 0 && "mt-4 border-t border-hairline pt-3")}>
          <summary className="cursor-pointer text-sm font-medium hover:underline">{reports.length} broker report{reports.length === 1 ? "" : "s"}{latestTarget != null && <span className="font-normal t-muted">, the latest with a target of {formatINR(latestTarget)}</span>}</summary>
          <ul className="mt-2">
            {reports.map((r, i) => (
              <li key={`${r.url}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-4 border-b border-hairline py-2 text-sm last:border-0">
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="truncate font-medium hover:underline" title={r.title || r.firm}>{r.firm}</a>
                <span className="tabular-nums">{r.target != null ? formatINR(r.target) : "—"}</span>
                <span className="w-20 text-right text-xs tabular-nums t-muted">{formatDate(r.date)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 t-caption">Source: Trendlyne broker reports</p>
        </details>
      )}
    </Panel>
  );
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  const days = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
  if (days < 1) return "today";
  if (days < 7) return `${days}d ago`;
  if (days < 60) return `${Math.floor(days / 7)}w ago`;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}
