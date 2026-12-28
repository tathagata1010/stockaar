// A company in thirty seconds: a few pictures made of the same hundred dots, each with one
// sentence worked out from the figures it shows. lib/story-pick.ts chooses which ones a company gets. No model writes any of it, so a story costs
// nothing to make and cannot say what the figures do not. lib/story-data.ts gathers the figures.
import type { Answer } from "./at-a-glance";
import { shareOut, spread, type Ink } from "./dots";
import type { Owners, OwnerKind } from "./owners";
import type { YearFigures } from "./statements";
import { sincePartingOf, type StockDay } from "./stock-days";
import { formatMoney } from "./utils";
import type { ShareholdingBreakdown } from "./xbrl-shp";

export const DOTS = 100;

type Base = { /** The conclusion. */ says: string; /** One more fact under the picture. */ note: string };
export type Scene =
  | (Base & { kind: "year"; values: number[]; began: string; marks: { i: number; text: string }[] })
  | (Base & { kind: "stacks"; stacks: { label: string; value: string; n: number; loss: boolean; ink?: Ink }[] })
  | (Base & { kind: "rank"; /** One dot for each company, largest first; `at` is this one's place. */ of: number; at: number })
  | (Base & { kind: "letter"; char: string })
  | (Base & { kind: "figure"; /** One number, written in dots (lib/dot-type.ts). */ text: string; way: -1 | 0 | 1; ink: Ink })
  | (Base & { kind: "list"; rows: { symbol: string; name: string; value: string; n: number; ink: Ink }[] })
  | (Base & { kind: "split"; parts: { n: number; big: string; small: string; ink: Ink }[] })
  | (Base & { kind: "verdict"; answers: { question: string; answer: string; good: boolean | null; href: string }[] });
export type Story = { symbol: string; name: string; /** Its line of work, in plain words. */ work: string; price: number | null; move: number | null; asOf: string; scenes: Scene[] };

const day = (iso: string, year = true) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" });
const pct = (v: number) => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1).replace(/\.0$/, "") : Math.round(Math.abs(v))}%`;
const rupees = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const price = (v: number) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: v < 100 ? 2 : 0, maximumFractionDigits: v < 100 ? 2 : 0 })}`;
/** Two figures are plenty for "about". */
const tidy = (v: number) => { const step = 10 ** Math.max(-2, Math.floor(Math.log10(v)) - 1); return Math.round(v / step) * step; };
const fy = (y: string) => (y.endsWith("-03") ? `FY${y.slice(2, 4)}` : y.slice(0, 4));

/** A hundred of a longer list, always with its true highest and lowest among them, since those are the two that get named. */
export function withPeaks(list: number[], n: number): number[] {
  const out = spread(list, n);
  if (list.length <= n) return out;
  const spot = (v: number) => { const i = list.indexOf(v); return { i, k: i === 0 ? 0 : i === list.length - 1 ? n - 1 : Math.max(1, Math.min(n - 2, Math.round((i / (list.length - 1)) * (n - 1)))) }; };
  const hi = spot(Math.max(...list)), lo = spot(Math.min(...list));
  out[hi.k] = list[hi.i];
  // Two that fall on one dot stand side by side, in the order they came.
  out[lo.k === hi.k ? (lo.i < hi.i ? Math.max(1, lo.k - 1) : Math.min(n - 2, lo.k + 1)) : lo.k] = list[lo.i];
  return out;
}

/** The share price over a year, or for as long as it has traded. */
export function yearScene(series: StockDay[], nifty: { days: string[]; closes: (number | null)[] } | null): Scene | null {
  const parted = sincePartingOf(series), all = parted?.closes ?? series.filter((d): d is StockDay & { close: number } => d.close !== null), last = all.at(-1);
  if (!last || all.length < 20) return null;
  // The same day a year earlier, or the first session after it.
  const target = `${Number(last.day.slice(0, 4)) - 1}${last.day.slice(4)}`, from = Math.max(0, all.findIndex((d) => d.day >= target)), run = all.slice(from), first = run[0], whole = !parted && first.day <= dayAfter(target, 5);
  const values = withPeaks(run.map((d) => d.close), DOTS), change = (last.close / first.close - 1) * 100;
  const high = values.indexOf(Math.max(...values)), low = values.indexOf(Math.min(...values));
  const since = whole ? "in a year" : `since ${day(first.day)}`;
  const a = nifty ? nifty.closes[nifty.days.indexOf(first.day)] : null, b = nifty ? nifty.closes[nifty.days.indexOf(last.day)] : null, index = a && b ? (b / a - 1) * 100 : null;
  const against = index === null ? "" : ` The Nifty 50 ${Math.abs(index) < 0.5 ? "hardly moved" : `${index > 0 ? "rose" : "fell"} ${pct(index)}`}.`;
  return {
    kind: "year",
    says: Math.abs(change) < 2 ? `The price is about where it was ${whole ? "a year ago" : `on ${day(first.day)}`}` : `The price ${change > 0 ? "rose" : "fell"} ${pct(change)} ${since}`,
    note: `${parted ? "It split off part of its business that day. " : ""}₹10,000 then would be ${rupees(10_000 * (1 + change / 100))} now, before dividends.${against}`,
    values,
    began: `${price(first.close)} on ${day(first.day, false)}`,
    marks: [{ i: high, text: price(values[high]) }, ...(low !== high ? [{ i: low, text: price(values[low]) }] : [])],
  };
}
const dayAfter = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86_400_000).toISOString().slice(0, 10);

/** Yearly profit: a hundred dots shared out over the years that made one. */
export function profitScene(years: YearFigures[]): Scene | null {
  const rows = years.filter((y): y is YearFigures & { profit: number } => typeof y.profit === "number" && Number.isFinite(y.profit)).slice(-5);
  if (rows.length < 3) return null;
  const counts = shareOut(rows.map((r) => r.profit), DOTS), total = rows.reduce((a, r) => a + Math.max(0, r.profit), 0), first = rows[0], last = rows.at(-1)!, money = (v: number) => formatMoney(Math.abs(v) * 1e7);
  if (!(total > 0)) return null;
  const times = last.profit / first.profit, lost = rows.filter((r) => r.profit <= 0).length;
  const margin = (r: YearFigures) => (r.sales && r.profit !== undefined ? r.profit / r.sales : null), oneOff = (margin(last) ?? 0) > 0.6 && rows.slice(0, -1).every((r) => (margin(r) ?? 0) < 0.3);
  const says = last.profit <= 0 ? `It lost ${money(last.profit)} in ${fy(last.y)}`
    : first.profit <= 0 ? `From a loss in ${fy(first.y)} to a profit of ${money(last.profit)}`
    : times >= 1.05 ? `Yearly profit grew from ${money(first.profit)} to ${money(last.profit)}`
    : times <= 0.95 ? `Yearly profit shrank from ${money(first.profit)} to ${money(last.profit)}`
    : `Yearly profit is about what it was in ${fy(first.y)}`;
  return {
    kind: "stacks", says,
    note: `Each dot is about ${money(tidy(total / DOTS))} of profit.${oneOff ? ` ${fy(last.y)} profit is ${Math.round(margin(last)! * 100)}% of its sales, far above any year before, so look for a one-off gain.` : ""}${lost && last.profit > 0 && first.profit > 0 ? ` It made a loss in ${lost === 1 ? "one of these years" : `${lost} of these years`}.` : ""}`,
    stacks: rows.map((r, i) => ({ label: fy(r.y), value: r.profit > 0 ? money(r.profit) : "Loss", n: counts[i], loss: r.profit <= 0 })),
  };
}

/** Yearly sales, for a company whose profits leave nothing to draw. */
export function salesScene(years: YearFigures[]): Scene | null {
  const rows = years.filter((y): y is YearFigures & { sales: number } => typeof y.sales === "number" && Number.isFinite(y.sales) && y.sales > 0).slice(-5);
  if (rows.length < 2) return null;
  const counts = shareOut(rows.map((r) => r.sales), DOTS), total = rows.reduce((a, r) => a + r.sales, 0), first = rows[0], last = rows.at(-1)!, money = (v: number) => formatMoney(v * 1e7), times = last.sales / first.sales;
  const known = rows.filter((r) => typeof r.profit === "number"), losing = known.length === rows.length && known.every((r) => r.profit! <= 0);
  return {
    kind: "stacks",
    says: times >= 1.05 ? `Yearly sales grew from ${money(first.sales)} to ${money(last.sales)}` : times <= 0.95 ? `Yearly sales shrank from ${money(first.sales)} to ${money(last.sales)}` : `Yearly sales are about what they were in ${fy(first.y)}`,
    note: `Each dot is about ${money(tidy(total / DOTS))} of sales.${losing ? ` It made a loss in ${rows.length === 2 ? "both" : `all ${rows.length}`} of these years.` : ""}`,
    stacks: rows.map((r, i) => ({ label: fy(r.y), value: money(r.sales), n: counts[i], loss: false, ink: "d3" as Ink })),
  };
}

/** For a company that loses money: the loss beside every hundred rupees of sales. */
export function lossScene(years: YearFigures[]): Scene | null {
  const of = (r: YearFigures | undefined) => (r && typeof r.profit === "number" && typeof r.sales === "number" && r.sales > 0 ? (r.profit / r.sales) * 100 : null);
  const at = years.findLastIndex((r) => of(r) !== null), y = years[at], now = of(y);
  if (now === null || now > -0.5 || now < -1000) return null;
  const lost = Math.round(-now), [sold, gone] = shareOut([100, lost], DOTS), was = at > 0 ? of(years[at - 1]) : null;
  return {
    kind: "stacks", says: `For every ₹100 it sold in ${fy(y.y)}, it lost ₹${lost}`,
    note: `Its costs were higher than what it earned.${was === null ? "" : was >= 0 ? " The year before it made a profit." : Math.round(-was) === lost ? " The year before it was the same." : ` The year before it lost ₹${Math.round(-was)}.`}`,
    stacks: [{ label: "Sales", value: "₹100", n: sold, loss: false, ink: "d3" }, { label: "Loss", value: `₹${lost}`, n: gone, loss: true, ink: "down" }],
  };
}

/** Where a hundred rupees go: of sales, or for a lender, whose money it works with. */
export function moneyScene(years: YearFigures[], lender: boolean): Scene | null {
  const ok = (v: number | undefined): v is number => typeof v === "number" && Number.isFinite(v);
  const y0 = lender ? years.findLast((r) => ok(r.assets) && ok(r.equity) && r.assets > 0 && r.equity > 0 && r.equity < r.assets) : undefined, own = y0 ? Math.max(1, Math.round((y0.equity! / y0.assets!) * 100)) : 100;
  // Exchanges, depositories and holding companies share the sector with lenders but use their own money, so they are read like any other company.
  if (y0 && own <= 40) {
    return {
      kind: "split", says: `Of every ₹100 it works with, ₹${own} is its shareholders' own`, note: `The rest is owed to others: depositors, lenders or policyholders. That is usual in this business. ${fy(y0.y)} accounts.`,
      parts: [{ n: 100 - own, big: `₹${100 - own}`, small: "Owed to others", ink: "soft" }, { n: own, big: `₹${own}`, small: "Shareholders' money", ink: "d1" }],
    };
  }
  const kept = (r: YearFigures) => (ok(r.profit) && ok(r.sales) && r.sales > 0 ? (r.profit / r.sales) * 100 : null);
  const at = years.findLastIndex((r) => kept(r) !== null), y = years[at], now = y ? kept(y)! : null;
  if (!y || now === null || now < 0.5) return null;
  const share = (v: number | undefined) => (ok(v) && v > 0 ? Math.round((v / y.sales!) * 100) : 0);
  const profit = Math.round(now), tax = share(y.tax), interest = share(y.interest), wear = share(y.dep), rest = 100 - profit - tax - interest - wear;
  // A company that lives on other income keeps more than its sales explain.
  if (rest < 1 || profit < 1) return null;
  const before = at > 0 ? kept(years[at - 1]) : null, was = before === null ? "" : Math.round(before) === profit ? " The year before it was the same." : before < 0 ? " The year before it made a loss." : ` The year before it was ₹${Math.round(before)}.`;
  return {
    kind: "split", says: `Of every ₹100 it sold in ${fy(y.y)}, it kept ₹${profit}`, note: `What is left after all costs and tax.${was}`,
    parts: [
      { n: rest, big: `₹${rest}`, small: "Running the business", ink: "soft" as Ink }, { n: profit, big: `₹${profit}`, small: "Profit", ink: "d1" as Ink }, { n: tax, big: `₹${tax}`, small: "Tax", ink: "d2" as Ink },
      { n: wear, big: `₹${wear}`, small: "Wear and tear", ink: "d3" as Ink }, { n: interest, big: `₹${interest}`, small: "Interest", ink: "d4" as Ink },
    ].filter((p) => p.n > 0),
  };
}

const KINDS: { name: string; ink: Ink; of: (b: ShareholdingBreakdown) => number }[] = [
  { name: "Promoters", ink: "d1", of: (b) => b.promoter }, { name: "Foreign institutions", ink: "d2", of: (b) => b.fii }, { name: "Indian institutions", ink: "d3", of: (b) => b.dii },
  // The filing's "public": individuals, companies and holders of shares listed abroad.
  { name: "Everyone else", ink: "soft", of: (b) => b.retail + b.others },
];
const INSIDE: Record<OwnerKind, string | null> = { promoter: "Promoters", fund: "Indian institutions", insurer: "Indian institutions", pension: "Indian institutions", institution: "Indian institutions", foreign: null, government: null, company: null, person: null, other: null };

/** A hundred shares and who holds them. The full filing if we have it, else its promoters and named funds. */
export function ownersScene(quarters: ShareholdingBreakdown[], named?: Owners): Scene | null {
  // A sixth of a company does not change hands in one quarter. A jump like that is holders being counted under another heading, so nothing before it is compared.
  const latest = quarters.at(-1), year = quarters.slice(-5), recounted = year.some((q, i) => i > 0 && Math.abs(q.retail - year[i - 1].retail) > 6), first = year.length > 1 && !recounted ? year[0] : null;
  let rows: { name: string; ink: Ink; v: number }[], note = "";
  if (latest) {
    rows = KINDS.map((k) => ({ name: k.name, ink: k.ink, v: k.of(latest) })).filter((r) => r.v >= 0.5);
    const moves = first ? KINDS.slice(0, 3).map((k) => ({ name: k.name, was: k.of(first), by: k.of(latest) - k.of(first) })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)) : [], most = moves[0];
    note = !most ? `Filed for ${month(latest.asOnDate)}.` : Math.round(most.was) === Math.round(most.was + most.by) ? `Hardly anything has changed hands since ${month(first!.asOnDate)}.` : `In ${month(first!.asOnDate)}, ${most.name.replace(/^[PF]/, (c) => c.toLowerCase())} held ${Math.round(most.was)}, now ${Math.round(most.was + most.by)}.`;
  } else {
    const promoters = named?.promoters?.[0];
    if (!named || promoters === undefined) return null;
    const funds = named.holders.filter((h) => INSIDE[h.kind] === "Indian institutions").reduce((a, h) => a + h.pct, 0);
    rows = [{ name: "Promoters", ink: "d1" as Ink, v: promoters }, { name: "Named funds and insurers", ink: "d3" as Ink, v: funds }, { name: "Everyone else", ink: "soft" as Ink, v: Math.max(0, 100 - promoters - funds) }].filter((r) => r.v >= 0.5);
    note = `Filed for ${month(named.at)}.`;
  }
  const total = rows.reduce((a, r) => a + r.v, 0);
  if (rows.length < 2 || total < 95 || total > 105) return null;
  // Each owner's share rounded, and everyone else takes what is left, so the promoters' figure is the one the rest of the page shows.
  const counts = shareOut(rows.map((r) => r.v), DOTS), rest = rows.findIndex((r) => r.name === "Everyone else"), rounded = rows.map((r) => Math.round(r.v)), left = DOTS - rounded.reduce((a, n, i) => (i === rest ? a : a + n), 0);
  if (rest >= 0 && left > 0) rounded.forEach((n, i) => { counts[i] = i === rest ? left : n; });
  const top = rows.map((r, i) => ({ ...r, n: counts[i] })).sort((a, b) => b.n - a.n)[0], promoters = rows.findIndex((r) => r.name === "Promoters");
  return {
    kind: "split",
    says: promoters >= 0 ? `Its promoters own ${counts[promoters]} of every 100 shares` : top.name === "Everyone else" ? "It has no promoter" : `It has no promoter. ${top.name} own the most, ${top.n} of every 100 shares`,
    note, parts: rows.map((r, i) => ({ n: counts[i], big: String(counts[i]), small: r.name, ink: r.ink })).filter((p) => p.n > 0),
  };
}
const month = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** The six answers from the top of the stock page. */
export function verdictScene(answers: Answer[]): Scene | null {
  if (!answers.length) return null;
  const fine = answers.filter((a) => a.good === true).length, look = answers.filter((a) => a.good === false).length;
  return {
    kind: "verdict", says: `${fine} of ${answers.length} ${fine === 1 ? "looks" : "look"} fine${look ? `, ${look} worth a closer look` : ""}`, note: "Fixed rules, the same for every company. Not advice.",
    answers: answers.map((a) => ({ question: a.question, answer: a.answer, good: a.good ?? null, href: a.href })),
  };
}
