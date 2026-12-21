import type { CorporateActions as Actions, Dividend, Split } from "@/lib/events";
import { formatINR } from "@/lib/utils";
import { CollapsibleGroup } from "@/components/ui/CollapsibleGroup";

type TimelineItem =
  | { kind: "dividend"; date: number; amount: number }
  | { kind: "split"; date: number; numerator: number; denominator: number };

export function CorporateActions({ actions }: { actions: Actions }) {
  const { dividends, splits } = actions;
  if (!dividends.length && !splits.length) {
    return (
      <div className="rounded-lg border border-dashed border-hairline bg-card/60 p-6 t-body t-muted">
        No dividends or splits in the past five years.
      </div>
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
  // Cap initial render to the two most recent years; older years hide behind a toggle.
  const recentYears = yearEntries.slice(0, 2);
  const olderYears = yearEntries.slice(2);
  const olderCount = olderYears.reduce((s, [, list]) => s + list.length, 0);

  return (
    <div className="space-y-4">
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
