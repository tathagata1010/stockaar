import type { CorporateActions as Actions, Dividend, Split } from "@/lib/events";
import { formatINR } from "@/lib/utils";
import { CollapsibleGroup } from "@/components/ui/CollapsibleGroup";
import { Columns } from "@/components/charts/Columns";
import { Panel } from "@/components/ui/Panel";

type TimelineItem =
  | { kind: "dividend"; date: number; amount: number }
  | { kind: "split"; date: number; numerator: number; denominator: number };

export function CorporateActions({ actions }: { actions: Actions }) {
  const { dividends, splits } = actions;
  if (!dividends.length && !splits.length) {
    return (
      <Panel id="corporate-actions" title="Dividends and splits"><p className="text-sm t-muted">None in the past five years.</p></Panel>
    );
  }

  const oneYearAgo = Date.now() - 365 * 24 * 60 * 60 * 1000;
  const lastYearDivs = dividends.filter((d) => d.date >= oneYearAgo);
  const lastYearDivTotal = lastYearDivs.reduce((s, d) => s + d.amount, 0);

  const items: TimelineItem[] = [
    ...dividends.map((d): TimelineItem => ({ kind: "dividend", date: d.date, amount: d.amount })),
    ...splits.map((s): TimelineItem => ({ kind: "split", date: s.date, numerator: s.numerator, denominator: s.denominator })),
  ].sort((a, b) => b.date - a.date);

  const byYear = groupByYear(items);
  // Object keys that look like numbers come back smallest first.
  const yearEntries = Object.entries(byYear).sort(([a], [b]) => Number(b) - Number(a));
  // The chart shows every year, so the list opens with the newest one and the rest behind a button.
  const recentYears = yearEntries.slice(0, 1);
  const olderYears = yearEntries.slice(1);
  const olderCount = olderYears.reduce((s, [, list]) => s + list.length, 0);

  // Whole calendar years, so a year without a dividend shows as a gap and not as nothing.
  const nowYear = new Date().getFullYear();
  const paid = Array.from({ length: 6 }, (_, i) => nowYear - 5 + i).map((y) => ({ y, sum: dividends.filter((d) => new Date(d.date).getFullYear() === y).reduce((s, d) => s + d.amount, 0) }));
  const since = paid.findIndex((p) => p.sum > 0);

  return (
    <Panel id="corporate-actions" title="Dividends and splits" lead={lastYearDivTotal > 0 ? `${formatINR(lastYearDivTotal)} a share paid over the past year` : "No dividend over the past year"}>
    <div className="space-y-4">
      {dividends.length > 1 && <Columns unit="rupees" labels={paid.slice(since).map((p) => String(p.y))} series={[{ name: "Dividends a share", tone: "d3", values: paid.slice(since).map((p) => p.sum) }]} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard label="Dividends, past year" value={lastYearDivTotal > 0 ? formatINR(lastYearDivTotal) : "—"} sub={`${lastYearDivs.length} payouts`} />
        <SummaryCard label="Dividends, 5 years" value={dividends.length.toString()} sub="payouts" />
        <SummaryCard label="Splits, 5 years" value={splits.length.toString()} sub={splits.length ? "events" : "none"} />
        <SummaryCard label="Latest" value={items[0] ? formatRelative(items[0].date) : "—"} sub={items[0] ? labelFor(items[0]) : ""} />
      </div>

      <div>
        <CollapsibleGroup
          className="space-y-5"
          moreLabel={`Show ${olderCount} older action${olderCount === 1 ? "" : "s"}`}
          head={
            <div className="space-y-5">
              {recentYears.map(([year, list]) => (
                <YearBlock key={year} year={year} items={list} />
              ))}
            </div>
          }
          tail={olderYears.map(([year, list]) => (
            <div key={year} className="mt-5">
              <YearBlock year={year} items={list} />
            </div>
          ))}
        />
      </div>
    </div>
    </Panel>
  );
}

function YearBlock({ year, items }: { year: string; items: TimelineItem[] }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2 t-label">
        <span>{year}</span>
        <div className="h-px flex-1 bg-hairline" />
      </div>
      <ul className="border-t border-border">
        {items.map((item, i) => (
          <li key={`${item.kind}-${item.date}-${i}`} className="flex items-center justify-between gap-3 border-b border-hairline py-2 text-sm">
            <span>{labelFor(item)}</span>
            <span className="t-muted">{formatDate(item.date)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SummaryCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="border-l border-border pl-3">
      <div className="t-label">{label}</div>
      <div className="mt-0.5 text-base font-bold t-num">{value}</div>
      {sub && <div className="t-caption t-muted">{sub}</div>}
    </div>
  );
}

function labelFor(item: TimelineItem | Dividend | Split): string {
  if ("kind" in item) {
    if (item.kind === "dividend") return `Dividend ${formatINR(item.amount)} per share`;
    return `Split ${item.numerator}:${item.denominator}`;
  }
  if ("amount" in item) return `Dividend ${formatINR(item.amount)} per share`;
  return `Split ${item.numerator}:${item.denominator}`;
}

function formatDate(t: number): string {
  return new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatRelative(t: number): string {
  const days = Math.floor((Date.now() - t) / (24 * 60 * 60 * 1000));
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

function groupByYear(items: TimelineItem[]): Record<string, TimelineItem[]> {
  const out: Record<string, TimelineItem[]> = {};
  for (const item of items) {
    const year = new Date(item.date).getFullYear().toString();
    (out[year] ??= []).push(item);
  }
  return out;
}
