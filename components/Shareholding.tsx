import type { ShareholdingTimeline as TimelineData } from "@/lib/xbrl-shp";
import { Columns, TONE, type Tone } from "@/components/charts/Columns";
import { ChangeBars } from "@/components/charts/Compare";
import { ViewPanel } from "@/components/ui/ViewPanel";
import { cn } from "@/lib/utils";
import { SHAREHOLDING_CATEGORIES } from "@/lib/chart-theme";

const day = (s: string) => (Number.isFinite(Date.parse(s)) ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : s);
const month = (s: string, year: "2-digit" | "numeric" = "2-digit") => new Date(s).toLocaleDateString("en-IN", { month: "short", year });
const NAMES: Record<string, string> = { promoter: "Promoters", fii: "Foreign institutions", dii: "Indian institutions", retail: "Individuals", others: "Others" };
const TONES: Record<string, Tone> = { promoter: "d1", fii: "d2", dii: "d3", retail: "d4", others: "soft" };

/** Who holds the shares, quarter by quarter, and who has been adding or cutting. */
export function Shareholding({ timeline }: { timeline?: TimelineData | null }) {
  const latest = timeline?.latest ?? null;
  const quarters = timeline?.quarters ?? [];
  if (!latest) return <p className="card p-4 text-sm t-mid sm:p-5">No ownership filing is available yet. Companies file one each quarter, so newly listed ones take a while to appear.</p>;
  const previous = quarters.length >= 2 ? quarters[quarters.length - 2] : null;
  const first = quarters.length > 2 ? quarters[0] : null;
  const kinds = SHAREHOLDING_CATEGORIES.filter((c) => c.pick(latest) >= 0.05 || Math.max(0, ...quarters.map(c.pick)) >= 0.05);
  const moves = (from: typeof latest) => kinds.map((c) => ({ name: NAMES[c.key] ?? c.label, value: Math.round((c.pick(latest) - c.pick(from)) * 100) / 100 }));
  const views = [
    ...(first ? [{ id: "all", label: `Since ${month(first.asOnDate)}`, chart: <ChangeBars rows={moves(first)} format={change} /> }] : []),
    ...(previous ? [{ id: "q", label: "Past quarter", chart: <ChangeBars rows={moves(previous)} format={change} /> }] : []),
  ];

  const movesSay = (list: { name: string; value: number }[], when: string) => {
    const sorted = [...list].sort((a, b) => b.value - a.value), top = sorted[0], low = sorted.at(-1)!;
    if (top.value < 0.1 && low.value > -0.1) return `Hardly anything has changed hands ${when}`;
    const added = top.value >= 0.1 ? `${top.name} added the most, ${top.value.toFixed(1)} points` : "", cut = low.value <= -0.1 ? `${low.name} cut the most, ${Math.abs(low.value).toFixed(1)} points` : "";
    return `${[added, cut].filter(Boolean).join(". ")}, ${when}`;
  };

  const table = (
    <table className="data-table">
      <thead>
        <tr>
          <th>Owner</th>
          <th className="num">Holds</th>
          {previous && <th className="num">In a quarter</th>}
          {first && <th className="num">Since {month(first.asOnDate, "numeric")}</th>}
        </tr>
      </thead>
      <tbody>
        {kinds.map((c) => (
          <tr key={c.key}>
            <td className="whitespace-nowrap"><span aria-hidden className={cn("mr-2 inline-block h-2.5 w-2.5 rounded-sm", TONE[TONES[c.key]])} />{NAMES[c.key] ?? c.label}</td>
            <td className="num font-medium">{c.pick(latest).toFixed(2)}%</td>
            {previous && <td className="num">{change(c.pick(latest) - c.pick(previous))}</td>}
            {first && <td className="num">{change(c.pick(latest) - c.pick(first))}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
  const source = <>Filed for {day(latest.asOnDate)}.{timeline?.latestXbrlUrl && <> <a href={timeline.latestXbrlUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-fg">See the filing</a></>}</>;

  return (
    <div className={cn("grid gap-4", views.length > 0 && "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]")}>
      <ViewPanel title="Who owns it" lead={leadFor(kinds.map((c) => ({ name: NAMES[c.key] ?? c.label, value: c.pick(latest) })))} note={source}
        views={[{ id: "all", label: "All", chart: quarters.length >= 2 ? <Columns stacked unit="percent" labels={quarters.map((q) => month(q.asOnDate))} series={kinds.map((c) => ({ name: NAMES[c.key] ?? c.label, tone: TONES[c.key], values: quarters.map(c.pick) }))} /> : table, table: quarters.length >= 2 ? table : undefined }]} />
      {views.length > 0 && <ViewPanel title="Who added, who cut" lead={movesSay(moves(first ?? previous!), first ? `since ${month(first.asOnDate)}` : "in a quarter")} note="In percentage points. A change of owner is neither good nor bad by itself." views={views} />}
    </div>
  );
}

/** "Promoters hold the most, 43 of every 100 shares." */
function leadFor(rows: { name: string; value: number }[]): string {
  const top = [...rows].sort((a, b) => b.value - a.value)[0];
  return top ? `${top.name} hold the most: ${Math.round(top.value)} of every 100 shares.` : "";
}

// Not coloured: a change of owner is neither good nor bad by itself.
function change(v: number): string {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? "No change" : `${r > 0 ? "+" : "\u2212"}${Math.abs(r).toFixed(2)}`;
}
