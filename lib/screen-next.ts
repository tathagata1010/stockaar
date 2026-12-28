// What to ask next of a list of stocks. Every suggestion is run before it is shown, so it
// carries the number it leaves. No model is asked: the ideas are fixed and the counts are sums.
import { readRule } from "./formula";
import { FILTERS, describe, isActive, screen, type ScreenParams } from "./screen";
import type { StockTechnical } from "./technical-universe";
import type { UniverseRow } from "./universe";

type About = "price" | "quality" | "debt" | "growth" | "record" | "cash" | "trend" | "income" | "outlook";
type Idea = { k: string; v: string; about: About; says: string; why: string };

const IDEAS: Idea[] = [
  { k: "earnGrowMin", v: "15", about: "growth", says: "Profit rising now", why: "Latest quarter up 15% or more on a year ago" },
  { k: "deMax", v: "50", about: "debt", says: "Owe little", why: "Debt under half of shareholders' money" },
  { k: "peMax", v: "25", about: "price", says: "Not expensive", why: "P/E of 25 or less" },
  { k: "roceMin", v: "18", about: "quality", says: "Earn well on their money", why: "Return on capital of 18% or more" },
  { k: "cashMin", v: "90", about: "cash", says: "Profit arrived as cash", why: "90% or more of it, over three years" },
  { k: "profit3Min", v: "12", about: "record", says: "Profit up for years", why: "12% a year or more, over three years" },
  { k: "stage", v: "rising", about: "trend", says: "Price is trending up", why: "Above its 50-day average, and that above the 200-day" },
  { k: "outlook", v: "positive", about: "outlook", says: "Management expects growth", why: "From its latest earnings call" },
  { k: "offHighMin", v: "25", about: "trend", says: "Well below their high", why: "25% or more under the one-year high" },
  { k: "divMin", v: "2", about: "income", says: "Pay a fair dividend", why: "2% of the price a year, or more" },
];

const ABOUT: Record<string, About> = {
  peMin: "price", peMax: "price", pbMax: "price", impliedMax: "price", valMin: "price", fcfyMin: "price", deMax: "debt", icovMin: "debt", debtCutMax: "debt",
  roceMin: "quality", roeMin: "quality", roaMin: "quality", pmMin: "quality", fscoreMin: "quality", qulMin: "quality", scoreMin: "quality", signal: "quality",
  earnGrowMin: "growth", revGrowMin: "growth", grwMin: "growth", sales3Min: "record", profit3Min: "record", cashMin: "cash", divMin: "income", outlook: "outlook", targets: "outlook",
  strengthMin: "trend", strengthMax: "trend", r1mMin: "trend", r3mMin: "trend", r3mMax: "trend", r1yMin: "trend", r1yMax: "trend", offHighMax: "trend", offHighMin: "trend", offLowMax: "trend",
  rsiMin: "trend", rsiMax: "trend", posMin: "trend", posMax: "trend", momMin: "trend", stage: "trend",
};
/** The same for a typed rule, by the table column each figure sits in. */
const BY_COLUMN: Record<string, About> = { pe: "price", ig: "price", fy: "price", roe: "quality", rc: "quality", fs: "quality", deb: "debt", ey: "growth", ry: "growth", s3: "record", p3: "record", cf: "cash", dy: "income", st: "trend", r1m: "trend", r3m: "trend", r6m: "trend", r1y: "trend", hi: "trend", rsi: "trend" };

/** What a careful reader checks next, given what they began with. Growth can be bought with debt; a low price can be deserved. */
const FOLLOW: Record<About, About[]> = {
  growth: ["record", "debt", "price", "cash"], record: ["price", "cash", "growth"], price: ["quality", "debt", "growth"], quality: ["price", "debt", "growth"],
  trend: ["growth", "price", "debt"], debt: ["quality", "growth", "price"], income: ["cash", "debt", "record"], cash: ["price", "growth", "debt"], outlook: ["growth", "price", "debt"],
};

export type Step = { key: string; params: Record<string, string>; says: string; why: string; count: number };
export type Next = {
  /** Up to three questions that would shorten the list, with what each leaves. */
  narrow: Step[];
  /** When almost nothing passes: the settings to let go of, with what that brings back. */
  loosen: Step[];
  /** What sets this list apart from all stocks, most striking first. */
  stands: string[];
};
type Flows = Record<string, { fiiNet: number; diiNet: number; instNet: number }> | null;

const LENDERS = new Set(["Banks", "NBFC", "Insurance"]);
const median = (v: (number | null | undefined)[]) => {
  const s = v.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b), m = s.length >> 1;
  return s.length < 8 ? null : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const moved = (v: number) => (Math.round(v) === 0 ? "did not move" : `${v > 0 ? "rose" : "fell"} ${Math.abs(Math.round(v))}%`);

function standsOut(list: UniverseRow[], all: UniverseRow[], tech: Record<string, StockTechnical> | null, asked: Set<About>, params: ScreenParams): string[] {
  if (list.length < 8 || list.length > all.length * 0.8) return [];
  const out: { by: number; text: string }[] = [];
  if (!params.sector && !params.industry && !params.theme) {
    const share = (rows: UniverseRow[], s: string) => rows.filter((r) => r.entry.sector === s).length / rows.length;
    const best = [...new Set(list.map((r) => r.entry.sector))].map((s) => ({ s, here: share(list, s), usual: share(all, s) })).sort((a, b) => b.here - b.usual - (a.here - a.usual))[0];
    if (best.here >= 0.2 && best.here >= best.usual * 1.8) out.push({ by: best.here / best.usual, text: `${Math.round(best.here * 100)}% of them are in ${best.s}. Among all stocks it is ${Math.round(best.usual * 100)}%.` });
  }
  const pair = (f: (r: UniverseRow) => number | null | undefined) => { const a = median(list.map(f)), b = median(all.map(f)); return a === null || b === null ? null : [a, b] as const; };
  if (!asked.has("trend")) {
    const y = pair((r) => tech?.[r.entry.symbol]?.r1y);
    if (y && Math.abs(y[0] - y[1]) >= 8) out.push({ by: 1 + Math.abs(y[0] - y[1]) / 12, text: `The typical one ${moved(y[0])} in a year. Across all stocks it ${moved(y[1])}.` });
  }
  if (!asked.has("price")) {
    const e = pair((r) => (r.fundamentals?.trailingPE ?? 0) > 0 ? r.fundamentals!.trailingPE : null);
    if (e && (e[0] / e[1] >= 1.3 || e[0] / e[1] <= 0.77)) out.push({ by: Math.max(e[0] / e[1], e[1] / e[0]) * 1.3, text: `The typical P/E here is ${Math.round(e[0])}. Across all stocks it is ${Math.round(e[1])}.` });
  }
  if (!asked.has("quality")) {
    const c = pair((r) => r.metrics?.roce);
    if (c && Math.abs(c[0] - c[1]) >= 4) out.push({ by: 1 + Math.abs(c[0] - c[1]) / 6, text: `They typically earn ${Math.round(c[0])}% a year on their capital. Across all stocks it is ${Math.round(c[1])}%.` });
  }
  if (!asked.has("growth")) {
    const g = pair((r) => (typeof r.fundamentals?.earningsGrowth === "number" ? r.fundamentals.earningsGrowth * 100 : null));
    if (g && Math.abs(g[0] - g[1]) >= 8) out.push({ by: 1 + Math.abs(g[0] - g[1]) / 14, text: `Profit at the typical one ${Math.round(g[0]) < 0 ? "fell" : "grew"} ${Math.abs(Math.round(g[0]))}% last quarter. Across all stocks it ${Math.round(g[1]) < 0 ? "fell" : "grew"} ${Math.abs(Math.round(g[1]))}%.` });
  }
  return out.sort((a, b) => b.by - a.by).slice(0, 2).map((x) => x.text);
}

export function nextFor(all: UniverseRow[], list: UniverseRow[], tech: Record<string, StockTechnical> | null, flows: Flows, raw: ScreenParams): Next {
  const params: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) if (v && k !== "ask" && describe(k, v)) params[k] = v;
  const on = Object.keys(params), asked = new Set(on.flatMap((k) => ABOUT[k] ?? []));
  const rule = params.rule ? readRule(params.rule) : null;
  if (rule?.ok) for (const f of rule.fields) { const about = f.column && BY_COLUMN[f.column]; if (about) asked.add(about); }
  const nothing: Next = { narrow: [], loosen: [], stands: [] };
  if (!on.length) return nothing;

  if (list.length < 5) {
    if (on.length < 2) return nothing;
    const loosen = on.map((k): Step => {
      const { [k]: _, ...rest } = params;
      return { key: k, params: rest, says: `Without “${describe(k, params[k])}”`, why: "", count: screen(all, tech, flows, rest).length };
    }).filter((s) => s.count > list.length && s.count < all.length).sort((a, b) => b.count - a.count).slice(0, 3);
    return { ...nothing, loosen };
  }

  const first = [...asked], order: About[] = [];
  for (let i = 0; i < 4; i++) for (const a of first) if (FOLLOW[a][i]) order.push(FOLLOW[a][i]);
  const place = (a: About) => { const i = order.indexOf(a); return i < 0 ? 99 : i; };
  // Borrowing is a lender's raw material, so asking a bank for low debt or return on capital means nothing.
  const lenders = list.filter((r) => LENDERS.has(r.entry.sector)).length > list.length / 2;
  const seen = new Set<About>(), narrow: Step[] = [];
  for (const idea of [...IDEAS].sort((a, b) => place(a.about) - place(b.about))) {
    if (narrow.length === 3) break;
    if (asked.has(idea.about) || seen.has(idea.about) || (lenders && (idea.about === "debt" || idea.k === "roceMin" || idea.about === "cash"))) continue;
    const count = screen(list, tech, flows, { [idea.k]: idea.v }).length;
    // Leaving nearly everything, or nearly nothing, is not a next step.
    if (count < Math.max(2, list.length * 0.06) || count > list.length * 0.75) continue;
    seen.add(idea.about);
    narrow.push({ key: idea.k, params: { ...params, [idea.k]: idea.v }, says: idea.says, why: idea.why, count });
  }
  return { narrow, loosen: [], stands: standsOut(list, all, tech, asked, params) };
}

/** Every idea is a real filter at a setting that does something. Checked by scripts/check-market.mts. */
export const ideasAreSound = () => IDEAS.every((i) => { const f = FILTERS.find((x) => x.name === i.k); return f ? isActive(f, i.v) : !!describe(i.k, i.v); });
