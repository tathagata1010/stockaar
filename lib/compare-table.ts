// Two to eight companies side by side: every line says which way is better, so the
// strongest on it can be marked, and lines where neither way is better are left alone.
import type { Filed } from "./filed-results";
import type { ScanRow } from "./scans";
import { OUTLOOKS } from "./outlook-view";
import { segmentView } from "./segments";
import type { UniverseRow } from "./universe";
import { isLender } from "./company-metrics";
import { formatCompactINR, formatINR, formatPct } from "./utils";

export type CompareSide = { row: UniverseRow; scan?: ScanRow; filed?: Filed };
type Line = { label: string; hint?: string; better?: "high" | "low"; value: (s: CompareSide) => number | null | undefined; show: (v: number) => string; text?: (s: CompareSide) => string | null };
/** `size` is the figure against the largest on its line, 0 to 100, for lines worth drawing. */
export type CompareCell = { text: string; best: boolean; size?: number };
export type CompareGroup = { title: string; lines: { label: string; hint?: string; cells: CompareCell[] }[] };

const pct = (d = 1) => (v: number) => `${v.toFixed(d)}%`;
const part = (v: number | undefined) => (v === undefined ? null : v * 100);
/** A P/E below zero is a loss, not a bargain. */
const positive = (v: number | undefined | null) => (typeof v === "number" && v > 0 ? v : null);
const rupees = (v: number) => `${v < 0 ? "−" : ""}₹${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v)).toLocaleString("en-IN")}`;

const GROUPS: { title: string; lines: Line[] }[] = [
  { title: "Price and size", lines: [
    { label: "Share price", value: (s) => s.row.quote?.lastPrice, show: formatINR },
    { label: "Today", value: (s) => s.row.quote?.changePct, show: formatPct },
    { label: "Past year", better: "high", value: (s) => s.scan?.r1y, show: formatPct },
    { label: "Below its one-year high", value: (s) => s.scan?.hi, show: pct() },
    { label: "Value of the whole company", hint: "Market cap", value: (s) => s.row.fundamentals?.marketCap, show: formatCompactINR },
  ] },
  { title: "What you pay", lines: [
    { label: "Years of current profit", hint: "P/E", better: "low", value: (s) => positive(s.row.fundamentals?.trailingPE), show: (v) => v.toFixed(1) },
    { label: "Times what it owns", hint: "Price to book", better: "low", value: (s) => positive(s.row.fundamentals?.priceToBook), show: (v) => v.toFixed(1) },
    { label: "Growth the price assumes", hint: "A year, for ten years", better: "low", value: (s) => s.row.metrics?.implied, show: pct(0) },
    { label: "Dividend yield", better: "high", value: (s) => part(s.row.fundamentals?.dividendYield), show: pct() },
  ] },
  { title: "Growth", lines: [
    { label: "Sales, three years", hint: "A year", better: "high", value: (s) => s.row.metrics?.sales3, show: pct() },
    { label: "Profit, three years", hint: "A year", better: "high", value: (s) => s.row.metrics?.profit3, show: pct() },
    { label: "Sales, latest quarter", hint: "On a year before", better: "high", value: (s) => part(s.row.fundamentals?.revenueGrowth), show: pct() },
    { label: "Profit, latest quarter", hint: "On a year before", better: "high", value: (s) => part(s.row.fundamentals?.earningsGrowth), show: pct() },
  ] },
  { title: "Quality", lines: [
    { label: "Earned on money used", hint: "Return on capital", better: "high", value: (s) => s.row.metrics?.roce, show: pct() },
    { label: "Earned on shareholders' money", hint: "ROE", better: "high", value: (s) => part(s.row.fundamentals?.returnOnEquity), show: pct() },
    { label: "Kept from every ₹100 of sales", hint: "Net margin", better: "high", value: (s) => part(s.row.fundamentals?.profitMargin), show: rupees },
    { label: "Cash for every ₹100 of profit", hint: "Three years", better: "high", value: (s) => s.row.metrics?.cash, show: rupees },
    { label: "Healthier than last year", hint: "Piotroski, of 9", better: "high", value: (s) => s.row.metrics?.fscore, show: String },
  ] },
  { title: "Safety", lines: [
    { label: "Debt for every ₹100 of its own", hint: "Debt to equity", better: "low", value: (s) => (isLender(s.row.entry.sector) ? null : s.row.fundamentals?.debtToEquity), show: (v) => (v < 1 ? "Nothing" : rupees(v)) },
    { label: "Profit covers interest", hint: "Times", better: "high", value: (s) => s.row.metrics?.icov, show: (v) => (v > 99 ? "99+" : v.toFixed(1)) },
    { label: "Things to ask in the accounts", hint: "Of ten checks", better: "low", value: (s) => s.row.metrics?.flags, show: (v) => (v === 0 ? "None" : String(v)) },
  ] },
  { title: "The business", lines: [
    { label: "Where most sales come from", value: () => null, show: String, text: (s) => { const top = segmentView(s.filed, s.row.entry.name)?.rows[0]; return top ? `${top.name}, ${Math.round(top.share)}%` : null; } },
    { label: "What management expects", hint: "Latest call", value: () => null, show: String, text: (s) => OUTLOOKS.find((o) => o.value === s.row.outlook?.view)?.label ?? null },
  ] },
];

const known = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Lines nobody has a figure for are dropped, and the strongest figure on a line is marked unless all are level. */
export function compareTable(sides: CompareSide[]): CompareGroup[] {
  return GROUPS.map((g) => ({
    title: g.title,
    lines: g.lines.flatMap((l) => {
      if (l.text) {
        const cells = sides.map((s) => ({ text: l.text!(s) ?? "—", best: false }));
        return cells.some((c) => c.text !== "—") ? [{ label: l.label, hint: l.hint, cells }] : [];
      }
      const values = sides.map(l.value);
      const have = values.filter(known);
      if (!have.length) return [];
      const top = l.better && have.length > 1 ? l.show(l.better === "high" ? Math.max(...have) : Math.min(...have)) : null;
      const most = Math.max(...have.map(Math.abs));
      const size = (v: number) => (l.better && have.length > 1 && most > 0 && have.every((x) => x >= 0) ? { size: Math.max(0, Math.round((v / most) * 100)) } : {});
      // What reads the same is level. When over half are level at the top, nobody stands out.
      const level = have.filter((v) => l.show(v) === top).length;
      return [{ label: l.label, hint: l.hint, cells: values.map((v) => (known(v) ? { text: l.show(v), best: l.show(v) === top && level <= have.length / 2, ...size(v) } : { text: "—", best: false })) }];
    }),
  })).filter((g) => g.lines.length > 0);
}

/** The differences in words: who leads on what, by how much. Reported figures only, never a pick. */
export function compareWords(sides: CompareSide[]): string[] {
  const find = (label: string) => GROUPS.flatMap((g) => g.lines).find((l) => l.label === label)!;
  const leader = (label: string, say: (name: string, first: string, next: string, nextName: string) => string) => {
    const l = find(label);
    const ranked = sides.map((s) => ({ name: s.row.entry.name, v: l.value(s) })).filter((x): x is { name: string; v: number } => known(x.v)).sort((a, b) => (l.better === "low" ? a.v - b.v : b.v - a.v));
    if (ranked.length < 2 || l.show(ranked[0].v) === l.show(ranked[1].v)) return [];
    return [say(ranked[0].name, l.show(ranked[0].v), l.show(ranked[1].v), ranked[1].name)];
  };
  return [
    ...leader("Profit, three years", (n, a, b, m) => (a.startsWith("-") ? `No company here grew its profit over three years. ${n} shrank the least, ${a} a year.` : `${n} grew profit fastest over three years: ${a} a year. Next is ${m} with ${b}.`)),
    ...leader("Earned on money used", (n, a, b, m) => `${n} earns the most on the money it uses: ${a} a year, against ${b} at ${m}.`),
    ...leader("Years of current profit", (n, a, b, m) => `${n} costs the least against its profit: ${a} years of it. ${m} costs ${b}.`),
    ...leader("Debt for every ₹100 of its own", (n, a, b, m) => (a === "Nothing" ? `${n} owes next to nothing. ${m} owes ${b} for every ₹100 its shareholders own.` : `${n} owes the least: ${a} for every ₹100 its shareholders own. Next is ${m} with ${b}.`)),
  ];
}
