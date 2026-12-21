// Every screener filter, defined once. The sliders, the URL, the typed search, the
// AI connector and the results all read this list, so adding a filter is one line.
import { readRule } from "./formula";
import type { Sector } from "./nse-symbols";
import { OUTLOOKS } from "./outlook-view";
import { THEMES, findTheme, inTheme } from "./themes";
import type { Stage, StockTechnical } from "./technical-universe";
import type { UniverseRow } from "./universe";

export type FilterInput = { row: UniverseRow; t: StockTechnical | null; flow: { fiiNet: number; diiNet: number; instNet: number } | null };
export type FilterGroup = "Strength and trend" | "Value" | "Quality" | "Growth" | "Price now" | "Scores" | "Big investors";

export type Filter = {
  name: string;
  label: string;
  group: FilterGroup;
  min: number;
  max: number;
  step: number;
  unit?: string;
  /** "min" keeps values at or above the setting, "max" keeps values at or below it. */
  edge: "min" | "max";
  value: (c: FilterInput) => number | null | undefined;
  /** Extra words the typed search should recognise. */
  hint?: string;
};

const CR = 1e7;
const pct = (v: number | undefined) => (typeof v === "number" ? v * 100 : undefined);
const positive = (v: number | undefined) => (v && v > 0 ? v : undefined);

export const FILTERS: Filter[] = [
  { name: "strengthMin", label: "Strength rating", group: "Strength and trend", min: 0, max: 99, step: 1, edge: "min", value: (c) => c.t?.strength, hint: "1 to 99, 99 strongest; strong stocks, leaders: 80" },
  { name: "strengthMax", label: "Strength rating at most", group: "Strength and trend", min: 1, max: 99, step: 1, edge: "max", value: (c) => c.t?.strength, hint: "laggards, weak stocks: 30" },
  { name: "r1mMin", label: "1-month return", group: "Strength and trend", min: -50, max: 100, step: 1, unit: "%", edge: "min", value: (c) => c.t?.r1m },
  { name: "r3mMin", label: "3-month return", group: "Strength and trend", min: -50, max: 150, step: 1, unit: "%", edge: "min", value: (c) => c.t?.r3m },
  { name: "r3mMax", label: "3-month return at most", group: "Strength and trend", min: -50, max: 150, step: 1, unit: "%", edge: "max", value: (c) => c.t?.r3m, hint: "fallen, corrected" },
  { name: "r1yMin", label: "1-year return", group: "Strength and trend", min: -80, max: 300, step: 5, unit: "%", edge: "min", value: (c) => c.t?.r1y },
  { name: "r1yMax", label: "1-year return at most", group: "Strength and trend", min: -80, max: 300, step: 5, unit: "%", edge: "max", value: (c) => c.t?.r1y },
  { name: "offHighMax", label: "Below one-year high by at most", group: "Strength and trend", min: 0, max: 80, step: 1, unit: "%", edge: "max", value: (c) => c.t?.gapFromHigh, hint: "near 52-week high: 5" },
  { name: "offHighMin", label: "Below one-year high by at least", group: "Strength and trend", min: 0, max: 80, step: 1, unit: "%", edge: "min", value: (c) => c.t?.gapFromHigh, hint: "on a dip, beaten down: 25" },
  { name: "offLowMax", label: "Above one-year low by at most", group: "Strength and trend", min: 0, max: 200, step: 5, unit: "%", edge: "max", value: (c) => c.t?.gapFromLow, hint: "near 52-week low: 10" },
  { name: "rsiMin", label: "RSI", group: "Strength and trend", min: 0, max: 100, step: 1, edge: "min", value: (c) => c.t?.rsi, hint: "overbought: 70" },
  { name: "rsiMax", label: "RSI at most", group: "Strength and trend", min: 0, max: 100, step: 1, edge: "max", value: (c) => c.t?.rsi, hint: "oversold: 30" },
  { name: "volMin", label: "Volume against usual", group: "Strength and trend", min: 0, max: 10, step: 0.5, unit: "x", edge: "min", value: (c) => c.t?.volRatio, hint: "high volume: 2" },

  { name: "peMin", label: "P/E at least", group: "Value", min: 0, max: 100, step: 1, unit: "x", edge: "min", value: (c) => positive(c.row.fundamentals?.trailingPE) },
  { name: "peMax", label: "P/E", group: "Value", min: 0, max: 100, step: 1, unit: "x", edge: "max", value: (c) => positive(c.row.fundamentals?.trailingPE), hint: "cheap, undervalued: 20" },
  { name: "pbMax", label: "Price to book", group: "Value", min: 0, max: 20, step: 0.5, unit: "x", edge: "max", value: (c) => positive(c.row.fundamentals?.priceToBook) },
  { name: "divMin", label: "Dividend yield", group: "Value", min: 0, max: 10, step: 0.25, unit: "%", edge: "min", value: (c) => pct(c.row.fundamentals?.dividendYield), hint: "dividend stocks: 2" },

  { name: "fcfyMin", label: "Free cash, as % of market value", group: "Value", min: 0, max: 15, step: 0.5, unit: "%", edge: "min", value: (c) => c.row.metrics?.fcfy, hint: "average of three years; generates free cash: 3" },
  { name: "impliedMax", label: "Growth the price assumes", group: "Value", min: -10, max: 60, step: 1, unit: "% a year", edge: "max", value: (c) => c.row.metrics?.implied, hint: "low expectations: 8" },

  { name: "roceMin", label: "Return on capital (ROCE)", group: "Quality", min: 0, max: 60, step: 1, unit: "%", edge: "min", value: (c) => c.row.metrics?.roce, hint: "good: 18" },
  { name: "fscoreMin", label: "Piotroski score", group: "Quality", min: 0, max: 9, step: 1, edge: "min", value: (c) => c.row.metrics?.fscore, hint: "0 to 9; getting healthier: 7" },
  { name: "cashMin", label: "Cash received, as % of profit", group: "Quality", min: 0, max: 200, step: 5, unit: "%", edge: "min", value: (c) => c.row.metrics?.cash, hint: "over three years; profit backed by cash: 90" },
  { name: "icovMin", label: "Profit covers interest", group: "Quality", min: 0, max: 30, step: 0.5, unit: "x", edge: "min", value: (c) => c.row.metrics?.icov, hint: "interest coverage; comfortable: 4" },
  { name: "debtCutMax", label: "Change in debt, 3 years", group: "Quality", min: -100, max: 100, step: 5, unit: "%", edge: "max", value: (c) => c.row.metrics?.debt3, hint: "reducing debt: -30" },
  { name: "roeMin", label: "Return on equity", group: "Quality", min: 0, max: 60, step: 1, unit: "%", edge: "min", value: (c) => pct(c.row.fundamentals?.returnOnEquity), hint: "good or quality company: 15" },
  { name: "roaMin", label: "Return on assets", group: "Quality", min: 0, max: 40, step: 1, unit: "%", edge: "min", value: (c) => pct(c.row.fundamentals?.returnOnAssets) },
  { name: "pmMin", label: "Profit margin", group: "Quality", min: 0, max: 50, step: 1, unit: "%", edge: "min", value: (c) => pct(c.row.fundamentals?.profitMargin), hint: "profitable: 1" },
  { name: "deMax", label: "Debt, as % of equity", group: "Quality", min: 0, max: 300, step: 5, unit: "%", edge: "max", value: (c) => c.row.fundamentals?.debtToEquity, hint: "low debt: 50, debt free: 5" },
  { name: "betaMax", label: "Beta (swings against market)", group: "Quality", min: 0, max: 3, step: 0.1, edge: "max", value: (c) => c.row.fundamentals?.beta, hint: "stable, low volatility: 0.8" },

  { name: "revGrowMin", label: "Sales growth", group: "Growth", min: -20, max: 100, step: 1, unit: "%", edge: "min", value: (c) => pct(c.row.fundamentals?.revenueGrowth), hint: "latest quarter against a year ago; growing: 10, fast: 20" },
  { name: "earnGrowMin", label: "Profit growth", group: "Growth", min: -20, max: 100, step: 1, unit: "%", edge: "min", value: (c) => pct(c.row.fundamentals?.earningsGrowth), hint: "latest quarter against a year ago; profit rising or badh raha hai: 5" },

  { name: "sales3Min", label: "Sales growth a year, 3 years", group: "Growth", min: -10, max: 60, step: 1, unit: "%", edge: "min", value: (c) => c.row.metrics?.sales3, hint: "only when asked for several years; consistent growth: 15" },
  { name: "profit3Min", label: "Profit growth a year, 3 years", group: "Growth", min: -10, max: 60, step: 1, unit: "%", edge: "min", value: (c) => c.row.metrics?.profit3, hint: "only when asked for several years; long-term profit growth: 15" },

  { name: "priceMax", label: "Share price at most", group: "Price now", min: 10, max: 10000, step: 10, unit: "₹", edge: "max", value: (c) => c.row.quote?.lastPrice, hint: "stocks under 100 rupees: 100" },
  { name: "chgMin", label: "Change today", group: "Price now", min: -10, max: 10, step: 0.5, unit: "%", edge: "min", value: (c) => c.row.quote?.changePct },
  { name: "chgMax", label: "Change today at most", group: "Price now", min: -10, max: 10, step: 0.5, unit: "%", edge: "max", value: (c) => c.row.quote?.changePct },
  { name: "posMin", label: "Place in one-year range", group: "Price now", min: 0, max: 100, step: 5, unit: "%", edge: "min", value: (c) => c.row.rangePosition },
  { name: "posMax", label: "Place in one-year range at most", group: "Price now", min: 0, max: 100, step: 5, unit: "%", edge: "max", value: (c) => c.row.rangePosition },

  { name: "scoreMin", label: "Overall score", group: "Scores", min: 0, max: 100, step: 5, edge: "min", value: (c) => c.row.scorecard?.composite },
  { name: "valMin", label: "Value score", group: "Scores", min: 0, max: 100, step: 5, edge: "min", value: (c) => c.row.scorecard?.pillars.valuation.score },
  { name: "grwMin", label: "Growth score", group: "Scores", min: 0, max: 100, step: 5, edge: "min", value: (c) => c.row.scorecard?.pillars.growth.score },
  { name: "qulMin", label: "Quality score", group: "Scores", min: 0, max: 100, step: 5, edge: "min", value: (c) => c.row.scorecard?.pillars.quality.score },
  { name: "momMin", label: "Momentum score", group: "Scores", min: 0, max: 100, step: 5, edge: "min", value: (c) => c.row.scorecard?.pillars.momentum.score },

  { name: "instNetMin", label: "Net bulk and block deals by institutions", group: "Big investors", min: 0, max: 500, step: 5, unit: " Cr", edge: "min", value: (c) => c.flow && c.flow.instNet / CR, hint: "over 30 days" },
  { name: "fiiNetMin", label: "Net deals by foreign investors", group: "Big investors", min: 0, max: 300, step: 5, unit: " Cr", edge: "min", value: (c) => c.flow && c.flow.fiiNet / CR },
  { name: "diiNetMin", label: "Net deals by Indian institutions", group: "Big investors", min: 0, max: 300, step: 5, unit: " Cr", edge: "min", value: (c) => c.flow && c.flow.diiNet / CR },
];

export const FILTER_BY_NAME = new Map(FILTERS.map((f) => [f.name, f]));
export const FILTER_GROUPS: FilterGroup[] = ["Strength and trend", "Value", "Quality", "Growth", "Price now", "Scores", "Big investors"];

export const CAPS = [
  { value: "mega", label: "Over ₹2 lakh Cr", min: 200_000 * CR, max: Infinity },
  { value: "large", label: "₹50,000 Cr to ₹2 lakh Cr", min: 50_000 * CR, max: 200_000 * CR },
  { value: "mid", label: "₹10,000 to ₹50,000 Cr", min: 10_000 * CR, max: 50_000 * CR },
  { value: "small", label: "Under ₹10,000 Cr", min: 0, max: 10_000 * CR },
];

export const STAGES: { value: Stage; label: string; means: string }[] = [
  { value: "rising", label: "Rising", means: "Above the 50-day average, which is above the 200-day" },
  { value: "weakening", label: "Weakening", means: "Slipped below the 50-day average, long-term trend still up" },
  { value: "recovering", label: "Recovering", means: "Back above the 50-day average, long-term trend still down" },
  { value: "falling", label: "Falling", means: "Below the 50-day average, which is below the 200-day" },
];

export type ScreenParams = Record<string, string | undefined>;

/** Is this filter doing anything? A slider resting at its end is off. */
export function isActive(f: Filter, raw: string | undefined): boolean {
  if (raw === undefined || raw === "") return false;
  const n = Number(raw);
  return Number.isFinite(n) && (f.edge === "min" ? n > f.min : n < f.max);
}

/** The setting in words, for chips and shared links. */
export function describe(name: string, raw: string): string | null {
  if (name === "sector") return raw;
  if (name === "industry") return raw;
  if (name === "cap") return CAPS.find((c) => c.value === raw)?.label ?? null;
  if (name === "theme") return findTheme(raw)?.name ?? null;
  if (name === "outlook") { const o = OUTLOOKS.find((x) => x.value === raw); return o ? `Management outlook: ${o.label.toLowerCase()}${raw === "positive" ? " or better" : ""}` : null; }
  if (name === "rule") return raw;
  if (name === "targets") return raw === "raised" ? "Raised a target on the last call" : raw === "cut" ? "Cut a target on the last call" : null;
  if (name === "stage") return STAGES.find((s) => s.value === raw)?.label ?? null;
  if (name === "signal") return `${raw[0]}${raw.slice(1).toLowerCase()} signal`;
  const f = FILTER_BY_NAME.get(name);
  if (!f || !isActive(f, raw)) return null;
  const amount = f.unit === "₹" ? `₹${raw}` : `${raw}${f.unit ?? ""}`;
  const label = f.label.replace(/ at (most|least)$/, "").replace(/ by$/, "");
  return `${label} ${f.edge === "min" ? "≥" : "≤"} ${amount}`;
}

const SELECTS = ["theme", "outlook", "targets", "sector", "industry", "cap", "stage", "signal"] as const;

/** Keeps known filters with usable values and drops everything else. */
export function cleanParams(raw: Record<string, unknown>, sectors: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined || v === null || v === "" || v === "all") continue;
    const f = FILTER_BY_NAME.get(k);
    if (f) {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      const held = String(Number(Math.min(f.max, Math.max(f.min, n)).toFixed(2)));
      if (isActive(f, held)) out[k] = held;
    } else if (k === "sector") {
      const hit = sectors.find((s) => s.toLowerCase() === String(v).toLowerCase());
      if (hit) out.sector = hit;
    } else if (k === "theme" && THEMES.some((t) => t.id === v)) out.theme = String(v);
    else if (k === "outlook" && OUTLOOKS.some((o) => o.value === v)) out.outlook = String(v);
    else if (k === "targets" && (v === "raised" || v === "cut")) out.targets = String(v);
    else if (k === "rule") { const rule = readRule(String(v)); if (rule.ok) out.rule = rule.text; }
    else if (k === "cap" && CAPS.some((c) => c.value === v)) out.cap = String(v);
    else if (k === "stage" && STAGES.some((s) => s.value === v)) out.stage = String(v);
    else if (k === "signal" && ["POSITIVE", "NEUTRAL", "CAUTION"].includes(String(v))) out.signal = String(v);
    else if (k === "industry") out.industry = String(v).slice(0, 60);
  }
  return out;
}

export function screen(
  universe: UniverseRow[],
  tech: Record<string, StockTechnical> | null,
  flows: Record<string, { fiiNet: number; diiNet: number; instNet: number }> | null,
  params: ScreenParams,
): UniverseRow[] {
  const active = FILTERS.filter((f) => isActive(f, params[f.name]));
  const cap = CAPS.find((c) => c.value === params.cap);
  const rule = params.rule ? readRule(params.rule) : null;
  const on = (k: (typeof SELECTS)[number]) => params[k] !== undefined && params[k] !== "" && params[k] !== "all";
  return universe.filter((row) => {
    if (on("theme") && !inTheme(params.theme!, row.entry.symbol)) return false;
    if (on("outlook")) {
      const view = row.outlook?.view;
      // Asking for "positive" includes "upbeat".
      if (view !== params.outlook && !(params.outlook === "positive" && view === "upbeat")) return false;
    }
    if (on("targets") && !((row.outlook?.[params.targets as "raised" | "cut"] ?? 0) > 0)) return false;
    if (on("sector") && row.entry.sector !== (params.sector as Sector)) return false;
    if (on("industry") && row.entry.industry !== params.industry) return false;
    if (on("signal") && row.signal !== params.signal) return false;
    const t = tech?.[row.entry.symbol] ?? null;
    if (on("stage") && t?.stage !== params.stage) return false;
    if (cap) {
      const mc = row.fundamentals?.marketCap;
      if (!mc || mc < cap.min || mc >= cap.max) return false;
    }
    const input: FilterInput = { row, t, flow: flows?.[row.entry.symbol] ?? null };
    if (rule?.ok && !rule.test(input)) return false;
    return active.every((f) => {
      const v = f.value(input);
      if (typeof v !== "number" || !Number.isFinite(v)) return false;
      return f.edge === "min" ? v >= Number(params[f.name]) : v <= Number(params[f.name]);
    });
  });
}
