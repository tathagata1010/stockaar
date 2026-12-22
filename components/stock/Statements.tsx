import { Check, X } from "lucide-react";
import type { HealthTest } from "@/lib/company-metrics";
import type { YearFigures } from "@/lib/statements";
import { cn } from "@/lib/utils";

const yearName = (y: string) => (y.endsWith("-03") ? `FY${y.slice(2, 4)}` : new Date(`${y}-01`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }));

type Line = { label: string; get: (y: YearFigures) => number | undefined; strong?: boolean; percent?: boolean; unit?: "days" | "times" };
const part = (a: number | undefined, b: number | undefined) => (a !== undefined && b ? (a / b) * 100 : undefined);

const TABLES: { title: string; lines: Line[] }[] = [
  { title: "Profit and loss", lines: [
    { label: "Sales", get: (y) => y.sales, strong: true },
    { label: "Operating profit", get: (y) => y.op ?? y.ebit },
    { label: "Operating margin", get: (y) => part(y.op ?? y.ebit, y.sales), percent: true },
    { label: "Interest paid", get: (y) => y.interest },
    { label: "Profit before tax", get: (y) => y.pbt },
    { label: "Tax", get: (y) => y.tax },
    { label: "Net profit", get: (y) => y.profit, strong: true },
    { label: "Profit per ₹100 of sales", get: (y) => part(y.profit, y.sales), percent: true },
  ] },
  { title: "Balance sheet", lines: [
    { label: "Everything it owns", get: (y) => y.assets, strong: true },
    { label: "Cash", get: (y) => y.cash },
    { label: "Unsold stock", get: (y) => y.stock },
    { label: "Owed by customers", get: (y) => y.dues },
    { label: "Plants and property", get: (y) => y.ppe },
    { label: "Borrowings", get: (y) => y.debt },
    { label: "Shareholders' money", get: (y) => y.equity, strong: true },
  ] },
  { title: "Ratios", lines: [
    { label: "Return on capital", get: (y) => (y.ebit !== undefined && y.assets && y.cl !== undefined && y.assets > y.cl ? (y.ebit / (y.assets - y.cl)) * 100 : undefined), percent: true, strong: true },
    { label: "Days to collect from customers", get: (y) => (y.dues !== undefined && y.sales ? (y.dues / y.sales) * 365 : undefined), unit: "days" },
    { label: "Days of unsold stock", get: (y) => (y.stock !== undefined && y.sales ? (y.stock / y.sales) * 365 : undefined), unit: "days" },
    { label: "Debt per ₹100 of shareholders' money", get: (y) => (y.debt !== undefined && y.equity ? (y.debt / y.equity) * 100 : undefined) },
    { label: "Operating profit over interest", get: (y) => (y.ebit !== undefined && y.interest ? y.ebit / y.interest : undefined), unit: "times" },
  ] },
  { title: "Cash flow", lines: [
    { label: "From the business", get: (y) => y.ocf, strong: true },
    { label: "Spent on plants and equipment", get: (y) => y.capex },
    { label: "Left over (free cash flow)", get: (y) => y.fcf, strong: true },
    { label: "From investments", get: (y) => y.icf },
    { label: "From lenders and shareholders", get: (y) => y.fincf },
  ] },
];

const figure = (v: number | undefined, percent?: boolean, unit?: Line["unit"]) =>
  v === undefined || !Number.isFinite(v) ? "—" : percent ? `${v.toFixed(1)}%` : unit === "days" ? String(Math.round(v)) : unit === "times" ? (v > 999 ? "No interest to speak of" : `${v.toFixed(1)}x`) : Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-IN");

/** The full statements, folded away so the charts above stay the first thing people see. */
export function StatementTables({ years }: { years: YearFigures[] }) {
  if (years.length < 2) return null;
  return (
    <div>
      <h3 className="t-h3">The full statements</h3>
      <p className="mt-0.5 text-sm t-muted">In ₹ crore, by financial year</p>
      <div className="mt-3 border-t border-border">
        {TABLES.map((t, i) => {
          const lines = t.lines.filter((l) => years.some((y) => l.get(y) !== undefined));
          return lines.length > 0 && (
            <details key={t.title} open={i === 0} className="group border-b border-hairline">
              <summary className="cursor-pointer py-3 text-sm font-medium hover:underline">{t.title}</summary>
              <div className="overflow-x-auto pb-4">
                <table className="data-table">
                  <thead><tr><th>{t.title}</th>{years.map((y) => <th key={y.y} className="num">{yearName(y.y)}</th>)}<th className="num">Trend</th></tr></thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.label}>
                        <td className={cn("whitespace-nowrap", l.strong && "font-medium")}>{l.label}</td>
                        {years.map((y) => { const v = l.get(y); return <td key={y.y} className={cn("num", l.strong && "font-medium", v !== undefined && v < 0 && "text-danger")}>{figure(v, l.percent, l.unit)}</td>; })}
                        <td className="num"><Trend values={years.map((y) => l.get(y))} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

/** Four tiny bars, one a year, so the direction shows before the figures are read. */
function Trend({ values }: { values: (number | undefined)[] }) {
  const known = values.filter((v): v is number => v !== undefined && Number.isFinite(v));
  if (known.length < 2) return null;
  const top = Math.max(...known.map(Math.abs), 1e-9);
  const w = 6, gap = 3, h = 18;
  return (
    <svg width={values.length * (w + gap) - gap} height={h} viewBox={`0 0 ${values.length * (w + gap) - gap} ${h}`} aria-hidden className="ml-auto inline-block align-middle">
      {values.map((v, i) => {
        if (v === undefined || !Number.isFinite(v)) return null;
        const bh = Math.max(1.5, (Math.abs(v) / top) * h);
        return <rect key={i} x={i * (w + gap)} y={h - bh} width={w} height={bh} rx={1} className={v < 0 ? "fill-danger" : i === values.length - 1 ? "fill-brand" : "fill-border-strong"} />;
      })}
    </svg>
  );
}

/** Piotroski's nine tests, as questions with answers. */
export function HealthScore({ tests }: { tests: HealthTest[] }) {
  const passed = tests.filter((t) => t.pass).length;
  return (
    <div>
      <h3 className="t-h3">Is it healthier than last year? {passed} of 9</h3>
      <p className="mt-0.5 text-sm t-muted">Nine yes-or-no questions known as the Piotroski score. Seven or more is considered strong, three or fewer weak.</p>
      <ul className="mt-3 grid gap-x-12 border-t border-border md:grid-cols-2">
        {tests.map((t) => (
          <li key={t.question} className="flex items-start gap-2.5 border-b border-hairline py-2.5 text-sm">
            {t.pass ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-label="Yes" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-label="No" />}
            <span className="min-w-0"><span className="font-medium">{t.question}</span><span className="block t-muted">{t.detail}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
