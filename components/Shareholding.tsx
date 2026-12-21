import type { ShareholdingTimeline as TimelineData } from "@/lib/xbrl-shp";
import { ShareholdingPie } from "@/components/charts/ShareholdingPie";
import { SHAREHOLDING_CATEGORIES } from "@/lib/chart-theme";

const day = (s: string) => (Number.isFinite(Date.parse(s)) ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : s);
const NAMES: Record<string, string> = { promoter: "Promoters", fii: "Foreign institutions", dii: "Indian institutions", retail: "Individuals", others: "Others" };

export function Shareholding({ timeline }: { timeline?: TimelineData | null }) {
  const latest = timeline?.latest ?? null;
  const quarters = timeline?.quarters ?? [];
  if (!latest) return <p className="text-sm t-muted">No ownership filing is available yet. Companies file one each quarter, so newly listed ones take a while to appear.</p>;
  const previous = quarters.length >= 2 ? quarters[quarters.length - 2] : null;
  const first = quarters.length > 2 ? quarters[0] : null;

  return (
    <div>
      <div className="grid items-center gap-8 md:grid-cols-[200px_minmax(0,1fr)]">
        <ShareholdingPie breakdown={latest} />
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Owner</th>
                <th className="num">Holds</th>
                {previous && <th className="num">In a quarter</th>}
                {first && <th className="num">Since {new Date(first.asOnDate).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</th>}
                {first && <th className="num">Trend</th>}
              </tr>
            </thead>
            <tbody>
              {SHAREHOLDING_CATEGORIES.map((c) => {
                const now = c.pick(latest);
                const series = quarters.map(c.pick);
                if (now < 0.05 && Math.max(0, ...series) < 0.05) return null;
                return (
                  <tr key={c.key}>
                    <td className="whitespace-nowrap"><span aria-hidden className="mr-2 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.color }} />{NAMES[c.key] ?? c.label}</td>
                    <td className="num font-medium">{now.toFixed(2)}%</td>
                    {previous && <td className="num">{change(now - c.pick(previous))}</td>}
                    {first && <td className="num">{change(now - c.pick(first))}</td>}
                    {first && <td className="num"><Line values={series} color={c.color} /></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 t-caption">
        Filed for {day(latest.asOnDate)}. Changes are in percentage points.
        {timeline?.latestXbrlUrl && <> <a href={timeline.latestXbrlUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-fg">See the filing</a></>}
      </p>
    </div>
  );
}

// Not coloured: a change of owner is neither good nor bad by itself.
function change(v: number): string {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? "No change" : `${r > 0 ? "+" : "\u2212"}${Math.abs(r).toFixed(2)}`;
}

function Line({ values, color }: { values: number[]; color: string }) {
  const min = Math.min(...values);
  // At least half a point tall, so a holding that barely moved looks flat.
  const span = Math.max(Math.max(...values) - min, 0.5);
  const d = values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * 78 + 1).toFixed(1)} ${(22 - ((v - min) / span) * 18).toFixed(1)}`).join("");
  return <svg aria-hidden width="80" height="24" viewBox="0 0 80 24" className="inline-block"><path d={d} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" /></svg>;
}
