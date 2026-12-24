// The company's accounts as drawings, each with the full table one tap away.
import { Columns } from "@/components/charts/Columns";
import { RatioTile } from "@/components/charts/Compare";
import { ViewPanel } from "@/components/ui/ViewPanel";
import { StatementTable, yearName } from "@/components/stock/Statements";
import type { ReportedPeriod } from "@/lib/fundamentals";
import type { YearFigures } from "@/lib/statements";
import { cn, formatMoney } from "@/lib/utils";

const quarterName = (end: string) => new Date(end).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
const CR = 1e7;

function Periods({ rows, name, currency }: { rows: ReportedPeriod[]; name: (end: string) => string; currency?: string }) {
  const line = (label: string, get: (p: ReportedPeriod) => string, strong = false) => (
    <tr><td className={cn(strong && "font-medium")}>{label}</td>{rows.map((r) => <td key={r.end} className={cn(strong && "font-medium", get(r).startsWith("-") && "text-danger")}>{get(r)}</td>)}</tr>
  );
  return (
    <table className="data-table">
      <thead><tr><th>Period ending</th>{rows.map((r) => <th key={r.end}>{name(r.end)}</th>)}</tr></thead>
      <tbody>
        {line("Sales", (r) => formatMoney(r.sales, currency), true)}
        {line("Net profit", (r) => formatMoney(r.profit, currency), true)}
        {line("Profit per ₹100 of sales", (r) => (r.sales > 0 ? ((r.profit / r.sales) * 100).toFixed(1) : "—"))}
      </tbody>
    </table>
  );
}

const chartOf = (rows: ReportedPeriod[], name: (end: string) => string, currency?: string) => (
  <Columns tall currency={currency} labels={rows.map((r) => name(r.end))} series={[{ name: "Sales", tone: "soft", values: rows.map((r) => r.sales / CR) }, { name: "Net profit", tone: "d1", values: rows.map((r) => r.profit / CR) }]} />
);

/** The latest quarter against the same one a year before. */
function quarterSays(quarters: ReportedPeriod[]): string {
  const now = quarters.at(-1), before = now && quarters.find((q) => q.end.slice(5, 7) === now.end.slice(5, 7) && Number(now.end.slice(0, 4)) - Number(q.end.slice(0, 4)) === 1);
  if (!now || !before || before.sales <= 0) return "What came in, and what was left after every cost";
  const move = (a: number, b: number) => { const v = Math.round((b / a - 1) * 100); return v === 0 ? "held level" : `${v > 0 ? "rose" : "fell"} ${Math.abs(v)}%`; };
  const profit = now.profit <= 0 ? (before.profit > 0 ? "it slipped into a loss" : "it is still making a loss") : before.profit <= 0 ? "it moved from a loss to a profit" : `profit ${move(before.profit, now.profit)}`;
  return `Sales ${move(before.sales, now.sales)} on the same quarter last year, and ${profit}`;
}

/** What came in and what was left, by quarter and by year. */
export function SalesAndProfit({ quarters, years, statements, currency, lead }: { quarters: ReportedPeriod[]; years: ReportedPeriod[]; statements: YearFigures[]; currency?: string; lead?: React.ReactNode }) {
  const fy = (y: string) => `FY${y.slice(-2)}`;
  const views = [
    ...(quarters.length > 1 ? [{ id: "q", label: "Quarters", chart: chartOf(quarters, quarterName, currency), table: <Periods rows={quarters} name={quarterName} currency={currency} /> }] : []),
    ...(years.length > 1 ? [{ id: "y", label: "Years", chart: chartOf(years, fy, currency), table: statements.length > 1 ? <StatementTable title="Profit and loss" years={statements} /> : <Periods rows={years} name={fy} currency={currency} /> }] : []),
  ];
  if (!views.length) return null;
  return <ViewPanel id="sales" title="Sales and profit" lead={lead ?? quarterSays(quarters)} views={views} />;
}

export const has = (years: YearFigures[], ...keys: (keyof YearFigures)[]) => years.filter((y) => keys.every((k) => y[k] !== undefined)).length >= 2;

/** Who the money belongs to: shareholders, lenders, everyone else. */
export function BalanceSheet({ years, lender }: { years: YearFigures[]; lender: boolean }) {
  if (!has(years, "assets", "equity")) return null;
  const rows = years.filter((y) => y.assets !== undefined && y.equity !== undefined);
  const debt = (y: YearFigures) => Math.max(0, y.debt ?? 0), last = rows.at(-1)!;
  const own = Math.round((last.equity! / last.assets!) * 100);
  return (
    <ViewPanel id="balance" title="Who paid for what it owns" lead={`Of every ₹100 the company owns, ₹${own} is its shareholders' money${lender ? ". A lender mostly works with other people's money" : last.debt !== undefined ? ` and ₹${Math.round((debt(last) / last.assets!) * 100)} is borrowed` : ""}.`}
      views={[{ id: "y", label: "Years", chart: <Columns stacked labels={rows.map((y) => yearName(y.y))} series={[
        { name: "Shareholders' money", tone: "d1", values: rows.map((y) => Math.max(0, y.equity!)) },
        { name: "Borrowings", tone: "d2", values: rows.map(debt) },
        { name: lender ? "Deposits and other dues" : "Suppliers and others", tone: "soft", values: rows.map((y) => Math.max(0, y.assets! - Math.max(0, y.equity!) - debt(y))) },
      ]} />, table: <StatementTable title="Balance sheet" years={years} /> }]} />
  );
}

/** Whether the profit in the accounts turned up in the bank. */
export function CashFlow({ years }: { years: YearFigures[] }) {
  if (!has(years, "ocf", "profit")) return null;
  const rows = years.filter((y) => y.ocf !== undefined && y.profit !== undefined);
  const cash = rows.reduce((s, y) => s + y.ocf!, 0), profit = rows.reduce((s, y) => s + y.profit!, 0);
  const lead = profit <= 0 ? "There was no profit over these years to compare the cash with."
    : cash < 0 ? `Over ${rows.length} years the business reported a profit but used up cash.`
    : `Over ${rows.length} years, ₹${Math.round((cash / profit) * 100).toLocaleString("en-IN")} of cash came in for every ₹100 of profit.`;
  return (
    <ViewPanel id="cash" title="Does the profit arrive as cash?" lead={lead}
      views={[{ id: "y", label: "Years", chart: <Columns labels={rows.map((y) => yearName(y.y))} series={[{ name: "Cash from the business", tone: "d3", values: rows.map((y) => y.ocf) }, { name: "Net profit", tone: "d1", values: rows.map((y) => y.profit) }]} />, table: <StatementTable title="Cash flow" years={years} /> }]} />
  );
}

const over = (a?: number, b?: number, times = 100) => (a !== undefined && b !== undefined && b > 0 ? (a / b) * times : undefined);
const percent = (v: number) => `${v.toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
const days = (v: number) => `${Math.round(v)} days`;

/** Eight ratios, each with the year it is from, where it started and a bar a year. */
export function Ratios({ years, lender }: { years: YearFigures[]; lender: boolean }) {
  if (years.length < 2) return null;
  const labels = years.map((y) => yearName(y.y));
  const all: { name: string; help: string; get: (y: YearFigures) => number | undefined; format: (v: number) => string; lender?: boolean }[] = [
    { name: "Return on shareholders' money", help: "Net profit over shareholders' money", get: (y) => over(y.profit, y.equity), format: percent, lender: true },
    { name: "Return on all capital", help: "Operating profit over shareholders' money and long-term debt", get: (y) => (y.ebit !== undefined && y.assets !== undefined && y.cl !== undefined ? over(y.ebit, y.assets - y.cl) : undefined), format: percent },
    { name: "Operating margin", help: "Operating profit over sales", get: (y) => over(y.op ?? y.ebit, y.sales), format: percent },
    { name: "Net margin", help: "Net profit over sales", get: (y) => over(y.profit, y.sales), format: percent, lender: true },
    { name: "Debt per ₹100 of own money", help: "Borrowings over shareholders' money", get: (y) => over(y.debt, y.equity), format: (v) => `₹${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-IN")}` },
    { name: "Days to collect from customers", help: "Money owed by customers over a day's sales", get: (y) => over(y.dues, y.sales, 365), format: days },
    { name: "Days of unsold stock", help: "Unsold stock over a day's sales", get: (y) => over(y.stock, y.sales, 365), format: days },
    { name: "Own money per share", help: "Shareholders' money over the number of shares (book value)", get: (y) => (y.equity !== undefined && y.shares ? y.equity / y.shares : undefined), format: (v) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: v < 100 ? 1 : 0 })}`, lender: true },
  ];
  const tiles = all.filter((r) => (!lender || r.lender) && years.filter((y) => r.get(y) !== undefined).length >= 2);
  if (!tiles.length) return null;
  const known = years.filter((y) => y.profit !== undefined && y.equity !== undefined && y.equity > 0), [first, last] = [known[0], known.at(-1)];
  const earns = (y: YearFigures) => (y.profit! / y.equity!) * 100, rupees = (v: number) => `₹${Math.abs(v) < 10 ? v.toFixed(1) : Math.round(v)}`;
  const returnSays = first && last && first !== last
    ? earns(last) > 0 ? `It earns ${rupees(earns(last))} a year on every ₹100 of shareholders' money, ${earns(first) > 0 ? `against ${rupees(earns(first))}` : "after losing money"} in ${yearName(first.y)}` : `It lost ${rupees(earns(last))} on every ₹100 of shareholders' money in ${yearName(last.y)}`
    : "The latest year in full colour, earlier years fading behind it";
  return (
    <ViewPanel id="ratios" title="Ratios over the years" lead={returnSays}
      views={[{ id: "y", label: "Years", chart: <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{tiles.map((r) => <RatioTile key={r.name} name={r.name} help={r.help} values={years.map(r.get)} labels={labels} format={r.format} />)}</div>, table: lender ? undefined : <StatementTable title="Ratios" years={years} /> }]} />
  );
}
