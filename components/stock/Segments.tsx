import { Columns } from "@/components/charts/Columns";
import { ViewPanel } from "@/components/ui/ViewPanel";
import { cn, formatMoney } from "@/lib/utils";
import type { SegmentView } from "@/lib/segments";

/** Each business a company reports, with its share of sales drawn as a bar. */
export function Segments({ view, url }: { view: SegmentView; url?: string }) {
  const widest = Math.max(...view.rows.map((r) => r.share), 1);
  const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v) > 999 ? "999+" : Math.round(Math.abs(v))}%`;
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">Where the money comes from</h3>
      <ul className="mt-2 space-y-1 text-sm t-mid">{view.words.map((w) => <li key={w}>{w}</li>)}</ul>
      <div className="mt-3 overflow-x-auto">
        <table className="data-table">
          <thead><tr><th>Business</th><th className="!text-left">Share of sales</th><th className="num">Sales</th><th className="num">On a year ago</th><th className="num">Keeps per ₹100</th></tr></thead>
          <tbody>
            {view.rows.map((r) => (
              <tr key={r.name}>
                <td className="min-w-[130px] font-medium">{r.name}</td>
                <td className="min-w-[170px]">
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden className="h-2.5 flex-1 rounded-sm bg-bg-2"><span className="bar-in block h-full rounded-sm bg-d1" style={{ width: `${Math.max(1.5, (r.share / widest) * 100)}%` }} /></span>
                    <span className="w-9 text-right tabular-nums">{r.share < 1 ? "<1" : Math.round(r.share)}%</span>
                  </span>
                </td>
                <td className="num">{formatMoney(r.sales * 1e7)}</td>
                <td className="num">{r.growth === null ? "—" : signed(r.growth)}</td>
                <td className={cn("num", r.keeps !== null && r.keeps < 0 && "text-danger")}>{r.keeps === null ? "—" : `${r.keeps < 0 ? "−" : ""}₹${Math.abs(r.keeps) < 10 ? Math.abs(r.keeps).toFixed(1) : Math.round(Math.abs(r.keeps))}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 t-caption">
        For {view.period}, as the company filed it with NSE. Profit is before interest and tax.
        {url && <> <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Open the filing</a></>}
      </p>
    </section>
  );
}

const GROWTH_YEARS = [3, 5, 8];
type Year = { end: string; s: number | null; p: number | null };

/** Yearly growth over three, five and eight years, for as long as the filings go back. */
export function LongGrowth({ years }: { years: Year[] }) {
  const last = years.at(-1);
  if (!last) return null;
  const rate = (key: "s" | "p", n: number) => {
    const then = years.find((y) => Number(last.end.slice(0, 4)) - Number(y.end.slice(0, 4)) === n);
    const [a, b] = [then?.[key], last[key]];
    return a && b && a > 0 && b > 0 ? ((b / a) ** (1 / n) - 1) * 100 : null;
  };
  const spans = GROWTH_YEARS.filter((n) => rate("s", n) !== null || rate("p", n) !== null);
  if (!spans.length) return null;
  const lines = [["Sales", "s"], ["Net profit", "p"]] as const;
  const longest = [...spans].reverse().find((n) => rate("s", n) !== null && rate("p", n) !== null), s = longest && rate("s", longest)!, p = longest && rate("p", longest)!;
  const most = spans.at(-1)!, far = rate("s", most), began = years.find((y) => Number(last.end.slice(0, 4)) - Number(y.end.slice(0, 4)) === most)?.p;
  const went = (v: number) => `${v >= 0 ? "grew" : "fell"} ${Math.abs(v).toFixed(1)}%`;
  const says = longest && s !== undefined && p !== undefined
    ? p! < 0 || s! < 0 ? `Over ${longest} years sales ${went(s!)} and profit ${went(p!)} a year` : `Over ${longest} years profit grew ${Math.abs(p! - s!) < 0.5 ? "in step with" : p! > s! ? "faster than" : "slower than"} sales: ${p!.toFixed(1)}% a year against ${s!.toFixed(1)}%`
    : far !== null ? `Over ${most} years sales ${went(far)} a year${began !== undefined && began !== null && began <= 0 ? ". Profit began with a loss, so it has no growth rate" : ""}`
    : `Average yearly growth up to FY${last.end.slice(2, 4)}`;
  return (
    <ViewPanel title="Growth a year, over the long run" lead={says}
      views={[{
        id: "all", label: "All",
        chart: <Columns unit="percent" labels={spans.map((n) => `${n} years`)} series={[{ name: "Sales", tone: "soft", values: spans.map((n) => rate("s", n)) }, { name: "Net profit", tone: "d1", values: spans.map((n) => rate("p", n)) }]} />,
        table: (
          <table className="data-table">
            <thead><tr><th>Growth a year</th>{spans.map((n) => <th key={n}>{n} years</th>)}</tr></thead>
            <tbody>{lines.map(([name, key]) => <tr key={key}><td className="font-medium">{name}</td>{spans.map((n) => { const v = rate(key, n); return <td key={n} className={cn(v !== null && v < 0 && "text-danger")}>{v === null ? "—" : `${v.toFixed(1)}%`}</td>; })}</tr>)}</tbody>
          </table>
        ),
      }]} />
  );
}

/** NSE's copies of the annual reports, newest first. */
export function AnnualReports({ reports }: { reports: { year: number; url: string }[] }) {
  if (!reports.length) return null;
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <h3 className="t-h3">Annual reports</h3>
      <p className="mt-0.5 text-sm t-muted">The full account of each year, as filed. The chairman&apos;s letter and the auditor&apos;s report are the parts to read first.</p>
      <ul className="mt-3 flex flex-wrap gap-1.5 text-sm">
        {reports.map((r) => <li key={r.year}><a href={r.url} target="_blank" rel="noopener noreferrer" className="pill tabular-nums">FY{String(r.year).slice(2)}</a></li>)}
      </ul>
    </section>
  );
}
