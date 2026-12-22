// The latest results told in a few plain sentences, worked out from the reported
// figures by fixed rules. No model writes these, so every number is the reported one
// and the same results always read the same way.
import type { Fundamentals } from "@/lib/fundamentals";
import type { YearFigures } from "@/lib/statements";
import { quarterName } from "@/lib/ai/facts";
import { formatMoney } from "@/lib/utils";

export type Line = {
  /** A short lead, such as "This quarter". */
  topic: string;
  text: string;
  /** Whether a long-term owner would be glad to read it. Undefined when it is neither. */
  good?: boolean;
};

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pct = (v: number) => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}%`;
const moved = (v: number) => (Math.abs(v) < 0.5 ? "was flat" : `${v > 0 ? "rose" : "fell"} ${pct(v)}`);
const change = (now: number, then: number) => (then > 0 ? (now / then - 1) * 100 : null);
const crore = (v: number) => formatMoney(v * 1e7);
const fy = (y: string) => (y.endsWith("-03") ? `FY${y.slice(2, 4)}` : `the year to ${MONTH[Number(y.slice(5, 7)) - 1]} ${y.slice(0, 4)}`);
/** Profit kept from every ₹100 of sales. */
const per100 = (profit: number, sales: number) => (sales > 0 ? (profit / sales) * 100 : null);
const rupees = (v: number) => `₹${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("en-IN")}`;

export function resultsInWords(input: { f: Fundamentals | null; years: YearFigures[]; lender: boolean }): Line[] {
  const { f, lender } = input;
  const years = input.years.filter((y) => typeof y.sales === "number" && typeof y.profit === "number");
  const lines: Line[] = [];
  const inr = !f?.currency || f.currency === "INR";

  // The latest quarter, against the same quarter a year earlier.
  const q = f?.quarters?.at(-1);
  if (q && inr) {
    const end = new Date(q.end);
    const when = `the quarter to ${MONTH[end.getUTCMonth()]} ${end.getUTCFullYear()} (${quarterName(end)})`;
    const rg = typeof f?.revenueGrowth === "number" ? f.revenueGrowth * 100 : null;
    const eg = typeof f?.earningsGrowth === "number" ? f.earningsGrowth * 100 : null;
    const kept = per100(q.profit, q.sales);
    let text = q.profit >= 0
      ? `In ${when} it ${lender ? "earned" : "sold"} ${formatMoney(q.sales)} and kept ${formatMoney(q.profit)} as profit${kept !== null ? `, ${rupees(kept)} of every ₹100` : ""}.`
      : `In ${when} it ${lender ? "earned" : "sold"} ${formatMoney(q.sales)} but lost ${formatMoney(-q.profit)}.`;
    // A lender's quarterly income on Yahoo mixes definitions from year to year, so only its profit is compared.
    if (eg !== null && q.profit > 0) text += lender || rg === null
      ? ` Against the same quarter a year earlier, profit ${moved(eg)}.`
      : ` Against the same quarter a year earlier, sales ${moved(rg)} and profit ${moved(eg)}.`;
    lines.push({ topic: "This quarter", text, good: q.profit < 0 ? false : eg === null ? undefined : eg > 0 && (lender || (rg ?? 0) >= 0) ? true : eg < 0 ? false : undefined });
  }

  const last = years.at(-1);
  const before = years.at(-2);
  // The latest full year, against the one before.
  if (last && before) {
    const s = change(last.sales!, before.sales!);
    const p = change(last.profit!, before.profit!);
    const profitText = last.profit! < 0
      ? `lost ${crore(-last.profit!)}${before.profit! < 0 ? `, after losing ${crore(-before.profit!)} the year before` : ""}`
      : before.profit! < 0
        ? `made ${crore(last.profit!)} of profit, after losing ${crore(-before.profit!)} the year before`
        : `made ${crore(last.profit!)} of profit${p !== null ? `, ${p >= 0 ? "up" : "down"} ${pct(p)}` : ""}`;
    lines.push({
      topic: "The full year",
      text: `In ${fy(last.y)} it ${lender ? "earned" : "sold"} ${crore(last.sales!)}${s !== null ? `, ${s >= 0 ? "up" : "down"} ${pct(s)} on ${fy(before.y)}` : ""}, and ${profitText}.`,
      good: last.profit! < 0 ? false : before.profit! < 0 ? true : p === null ? undefined : p > 5 ? true : p < -5 ? false : undefined,
    });
  }

  // How the business grew over the years shown, a year at a time.
  const first = years[0];
  const span = last && first ? Number(last.y.slice(0, 4)) - Number(first.y.slice(0, 4)) : 0;
  if (last && first && span >= 2 && first.sales! > 0) {
    const sales = ((last.sales! / first.sales!) ** (1 / span) - 1) * 100;
    const profit = first.profit! > 0 && last.profit! > 0 ? ((last.profit! / first.profit!) ** (1 / span) - 1) * 100 : null;
    const was = per100(first.profit!, first.sales!);
    const now = per100(last.profit!, last.sales!);
    let text = `Since ${fy(first.y)}, ${lender ? "income" : "sales"} grew ${pct(sales)} a year${profit !== null ? ` and profit ${profit >= 0 ? "grew" : "shrank"} ${pct(profit)} a year` : ""}.`;
    if (!lender && was !== null && now !== null && was > 0 && Math.abs(now - was) >= 1) text += ` It now keeps ${rupees(now)} of every ₹100 of sales, against ${rupees(was)} then.`;
    lines.push({ topic: `${span} years`, text, good: profit === null ? undefined : profit > 10 && sales > 5 ? true : profit < 0 ? false : undefined });
  }

  if (!lender && last) {
    // Whether the profit arrived as cash.
    if (typeof last.ocf === "number" && last.profit! > 0) {
      const ratio = (last.ocf / last.profit!) * 100;
      const left = typeof last.fcf === "number" ? ` After ${crore(Math.abs(last.capex ?? 0))} spent on plants and equipment, ${last.fcf >= 0 ? `${crore(last.fcf)} was left over` : `it was ${crore(-last.fcf)} short`}.` : "";
      lines.push({
        topic: "Cash",
        text: last.ocf >= 0
          ? `The business brought in ${crore(last.ocf)} of cash in ${fy(last.y)}, ₹${Math.round(ratio)} for every ₹100 of profit.${left}`
          : `The business used up ${crore(-last.ocf)} of cash in ${fy(last.y)}, though it reported a profit.${left}`,
        good: ratio >= 80 ? true : ratio < 50 ? false : undefined,
      });
    }
    // Whether it borrowed more or paid some back.
    if (before && typeof last.debt === "number" && typeof before.debt === "number" && typeof last.equity === "number" && last.equity > 0) {
      const owes = (last.debt / last.equity) * 100;
      const d = change(last.debt, before.debt);
      const text = last.debt < 1
        ? "It has almost no borrowings."
        : `Borrowings ${d === null || Math.abs(d) < 5 ? "stayed near" : d > 0 ? `rose ${pct(d)} to` : `fell ${pct(d)} to`} ${crore(last.debt)}: ${rupees(owes)} for every ₹100 of shareholders' money.`;
      lines.push({ topic: "Debt", text, good: owes < 50 ? true : owes > 150 ? false : undefined });
    }
  }
  return lines;
}
