// Where a company's money comes from: each business it reports to NSE, its share of sales,
// how fast it grows and how much of its sales it keeps. Fixed rules over filed figures.
import type { Filed, FiledPeriod, SegmentPeriod } from "./filed-results";

export type SegmentRow = {
  name: string;
  /** Sales and profit before interest and tax, crore rupees. */
  sales: number;
  profit: number | null;
  /** Share of all segments' sales, %. */
  share: number;
  /** Growth on the year before, %. Null when there is no comparable figure. */
  growth: number | null;
  /** Profit kept from every ₹100 of its own sales. */
  keeps: number | null;
};
export type SegmentView = { rows: SegmentRow[]; period: string; words: string[] };

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (end: string) => `${MONTH[Number(end.slice(5, 7)) - 1]} ${end.slice(0, 4)}`;
const months = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const add = (rows: SegmentPeriod[], key: "rev" | "pft", i: number): number | null => (rows.every((r) => r[key][i] !== null) ? rows.reduce((sum, r) => sum + r[key][i]!, 0) : null);
const rupees = (v: number) => `₹${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}`;

export function segmentView(filed: Filed | undefined, company: string): SegmentView | null {
  const seg = filed?.seg;
  if (!seg) return null;
  const q = seg.quarters;
  const run = (rows: SegmentPeriod[]) => rows.length === 4 && months(rows[0].end, rows[3].end) === 9;
  /** Every business has a figure, and together they come to what the company says it sold. */
  const whole = (rows: SegmentPeriod[], filedRows: FiledPeriod[]) => {
    if (!rows.length || rows.some((r) => r.rev.some((v) => v === null))) return false;
    const parts = rows.reduce((sum, r) => sum + r.rev.reduce<number>((a, v) => a + v!, 0), 0);
    const sold = rows.reduce((sum, r) => sum + (filedRows.find((x) => x.end === r.end)?.s ?? NaN), 0);
    // Businesses sell to each other, so the parts can exceed the total, but not by half.
    return parts >= sold * 0.85 && parts <= sold * 1.5;
  };
  const yearBefore = (rows: SegmentPeriod[], from: SegmentPeriod[]) => rows.map((r) => from.find((x) => months(x.end, r.end) === 12)).filter((x) => x !== undefined);
  // The past four quarters if they are complete, else the last full year, else the last
  // quarter. A share of an incomplete total would be wrong, so there is no fourth choice.
  const choices = [
    { rows: run(q.slice(-4)) ? q.slice(-4) : [], from: q, filedRows: filed.quarters, period: (end: string) => `the year to ${label(end)}` },
    { rows: seg.years.slice(-1), from: seg.years, filedRows: filed.years, period: (end: string) => `FY${end.slice(2, 4)}` },
    { rows: q.slice(-1), from: q, filedRows: filed.quarters, period: (end: string) => `the quarter to ${label(end)}` },
  ];
  const choice = choices.find((c) => whole(c.rows, c.filedRows));
  if (!choice) return null;
  const now = choice.rows;
  const before = yearBefore(now, choice.from);
  const then = before.length === now.length ? before : [];

  const made = seg.names.map((name, i) => {
    const sales = add(now, "rev", i), profit = add(now, "pft", i);
    const was = then.length ? add(then, "rev", i) : null;
    return { name: name.replace(/\bopration/gi, "operation"), sales, profit, growth: sales !== null && was && was > 0 ? (sales / was - 1) * 100 : null };
  }).filter((r): r is typeof r & { sales: number } => r.sales !== null && r.sales > 0);
  const total = made.reduce((sum, r) => sum + r.sales, 0);
  if (made.length < 2 || total <= 0) return null;
  const rows: SegmentRow[] = made.map((r) => ({ ...r, share: (r.sales / total) * 100, keeps: r.profit === null ? null : (r.profit / r.sales) * 100 })).sort((a, b) => b.sales - a.sales);

  const words: string[] = [];
  const top = rows[0];
  const profits = rows.filter((r) => r.profit !== null);
  const earned = profits.reduce((sum, r) => sum + Math.max(0, r.profit!), 0);
  const topProfit = earned > 0 && top.profit !== null && top.profit > 0 ? Math.round((top.profit / earned) * 100) : null;
  words.push(`${top.name} brings in ${rupees(top.share)} of every ₹100 ${company} sells${topProfit !== null ? `, and ₹${topProfit} of every ₹100 of profit` : ""}.`);
  // Tiny businesses swing wildly, so only those with some weight are compared.
  // "Others grew fastest" tells nobody anything.
  const real = rows.filter((r) => r.share >= 3 && !/\bothers?\b/i.test(r.name));
  const fast = real.filter((r) => r.growth !== null).sort((a, b) => b.growth! - a.growth!)[0];
  if (fast && fast.growth! >= 5 && real.length > 1) words.push(`Growing fastest: ${fast.name}, up ${Math.round(fast.growth!)}% in a year.`);
  const shrinking = real.filter((r) => r.growth !== null && r.growth <= -5).sort((a, b) => a.growth! - b.growth!)[0];
  if (shrinking) words.push(`Shrinking: ${shrinking.name}, down ${Math.round(-shrinking.growth!)}%.`);
  const rich = real.filter((r) => r.keeps !== null && r.keeps > 0).sort((a, b) => b.keeps! - a.keeps!)[0];
  if (rich && rich.name !== top.name) words.push(`${rich.name} keeps the most: ${rupees(rich.keeps!)} of every ₹100 it sells.`);
  const losing = rows.filter((r) => r.profit !== null && r.profit < -Math.max(5, earned * 0.01)).sort((a, b) => a.profit! - b.profit!)[0];
  if (losing) words.push(`${losing.name} is losing money: ₹${Math.round(-losing.profit!).toLocaleString("en-IN")} Cr in the period.`);
  const old = seg.years[0];
  if (old && seg.years.length >= 4 && old.rev.every((v) => v !== null)) {
    const i = made.findIndex((r) => r.name === top.name) < 0 ? -1 : seg.names.findIndex((n) => n.replace(/\bopration/gi, "operation") === top.name), all = old.rev.reduce<number>((sum, v) => sum + Math.max(0, v ?? 0), 0);
    const was = old.rev[i] !== null && all > 0 ? (old.rev[i]! / all) * 100 : null;
    if (was !== null && Math.abs(was - top.share) >= 5) words.push(`In FY${old.end.slice(2, 4)}, ${top.name} was ${rupees(was)} of every ₹100.`);
  }
  return { rows, period: choice.period(now.at(-1)!.end), words: words.slice(0, 4) };
}
