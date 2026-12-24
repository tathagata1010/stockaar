import { Columns } from "@/components/charts/Columns";
import { Delta } from "@/components/ui/StockCells";
import { ViewPanel } from "@/components/ui/ViewPanel";
import { asOfLabel } from "@/lib/scan-data";
import { getTechnicals } from "@/lib/technical-universe";

const PERIODS = [["r1w", "1 week"], ["r1m", "1 month"], ["r3m", "3 months"], ["r6m", "6 months"], ["r1y", "1 year"]] as const;

/** A return means little alone, so each one sits beside the index over the same days. */
export async function ReturnsAgainstNifty({ symbol }: { symbol: string }) {
  const snap = await getTechnicals();
  const t = snap?.rows[symbol];
  if (!snap || !t) return <p className="text-sm t-muted">Returns are still loading. Reload in a few minutes.</p>;
  const rows = PERIODS.map(([key, label]) => ({ label, own: t[key], nifty: snap.nifty[key] }));
  const year = rows.findLast((r) => r.own !== null && r.nifty !== null);
  const gap = year ? year.own! - year.nifty! : 0;
  const lead = !year ? "Too new to compare." : `Over ${year.label.replace("1 ", "one ")} it is ${Math.abs(gap).toFixed(1)} points ${gap >= 0 ? "ahead of" : "behind"} the Nifty.`;
  return (
    <ViewPanel id="performance" title="Returns beside the Nifty" lead={lead}
      note={<>Price change over the last 5, 21, 63, 126 and 251 trading days, up to {asOfLabel(snap.asOf)}. Dividends are left out. The price chart counts calendar dates, so its figures differ slightly.</>}
      views={[{
        id: "all", label: "All",
        chart: <Columns unit="change" labels={rows.map((r) => r.label)} series={[{ name: symbol, tone: "d1", values: rows.map((r) => r.own) }, { name: "Nifty 50", tone: "soft", values: rows.map((r) => r.nifty) }]} />,
        table: (
          <table className="data-table">
            <thead><tr><th>Over</th><th>{symbol}</th><th>Nifty 50</th><th>Difference</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.label}><td className="font-medium">{r.label}</td><td><Delta value={r.own} /></td><td><Delta value={r.nifty} /></td><td>{r.own === null || r.nifty === null ? "Too new to say" : `${Math.abs(r.own - r.nifty).toFixed(1)} points ${r.own >= r.nifty ? "ahead" : "behind"}`}</td></tr>)}</tbody>
          </table>
        ),
      }]} />
  );
}
