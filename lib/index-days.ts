// Every NSE index, from the file NSE publishes after each close: level, P/E, P/B and yield.
// One file a day holds them all, so rotation, market mood and valuation cost two small
// downloads a day whatever the number of visitors. Everything here is arithmetic on those
// closes, written so the same functions give today's reading and every past one. That is
// what lets each page show what happened after readings like today's.

import { isFor } from "./stock-days";

export type IndexGroup = "Main" | "Sectors" | "Themes" | "Styles";

export type IndexRow = {
  /** Name as people write it: "Nifty Bank". */
  n: string;
  g: IndexGroup;
  /** Closes, one for each of `days`. */
  d: (number | null)[];
  /** Closes, one for each of `weeks`. */
  w: (number | null)[];
  /** Price to earnings, one for each of `weeks`. */
  pe: (number | null)[];
  /** The latest figures. */
  now: { pe: number | null; pb: number | null; dy: number | null };
};

export type IndexFile = {
  /** Sessions of the past year, oldest first. */
  days: string[];
  /** The last session of each week, oldest first. */
  weeks: string[];
  rows: Record<string, IndexRow>;
  vix: { d: (number | null)[]; w: (number | null)[] };
};

/** NSE began working out index P/E from consolidated profits on this day. Earlier figures are not comparable. */
export const PE_FROM = "2021-04-01";
/** Sessions of daily closes to keep: a year and a little. */
export const KEEP_DAYS = 262;

/* ---------- Reading NSE's file ---------- */

const MAIN = ["Nifty 50", "Nifty Next 50", "Nifty 100", "Nifty 200", "Nifty 500", "Nifty Midcap 150", "Nifty Midcap Select", "Nifty Smallcap 250", "Nifty Microcap 250", "Nifty LargeMidcap 250", "Nifty MidSmallcap 400", "Nifty Total Market", "Nifty SME Emerge"];
const SECTORS = ["Nifty Auto", "Nifty Bank", "Nifty Capital Goods", "Nifty Cement", "Nifty Chemicals", "Nifty Construction", "Nifty Consumer Durables", "Nifty Consumer Services", "Nifty Financial Services", "Nifty FMCG", "Nifty Healthcare", "Nifty Hospitals", "Nifty Housing Finance", "Nifty Insurance", "Nifty IT", "Nifty Media", "Nifty Metal", "Nifty NBFC", "Nifty Oil & Gas", "Nifty Pharma", "Nifty Power", "Nifty Private Bank", "Nifty PSU Bank", "Nifty Realty", "Nifty Retail", "Nifty Sugar & Ethanol", "Nifty Telecommunications"];
const THEMES = ["Nifty Energy", "Nifty India Consumption", "Nifty Commodities", "Nifty Infrastructure", "Nifty PSE", "Nifty CPSE", "Nifty Services Sector", "Nifty India Defence", "Nifty India Digital", "Nifty Mobility", "Nifty Housing", "Nifty Transportation & Logistics", "Nifty Rural", "Nifty Capital Markets", "Nifty India New Age Consumption", "Nifty India Railways PSU", "Nifty India Manufacturing", "Nifty EV & New Age Automotive", "Nifty India Tourism", "Nifty IPO", "Nifty India Internet", "Nifty MNC", "Nifty Tata Group", "Nifty Aditya Birla Group", "Nifty Mahindra Group", "Nifty AI Catalysts", "Nifty REITs & InvITs", "Nifty Conglomerate 50", "Nifty Non-Cyclical Consumer"];
const known = new Map<string, IndexGroup>([...MAIN.map((n) => [n.toLowerCase(), "Main"] as const), ...SECTORS.map((n) => [n.toLowerCase(), "Sectors"] as const), ...THEMES.map((n) => [n.toLowerCase(), "Themes"] as const)]);
const STYLE = /low.volatility|alpha|high beta|equal.weight|value|quality|momentum|growth|dividend opp|high dividend|esg|shariah|multifactor/i;
/** Bond, futures and leveraged indices, and near copies of an index already listed. */
const LEFT_OUT = /g-sec|gsec|bond|futures|arbitrage|leverage|inverse|rate index|usd|dividend points|liquid 15|25% cap|sectors 15|ex-bank|25\/50/i;

/** NSE has written the same index several ways over the years. */
export function indexName(raw: string): string {
  return raw.trim()
    .replace(/^CNX\b/i, "Nifty")
    .replace(/^nifty\s*/i, "Nifty ")
    .replace(/India Corporate Group Index - /i, "")
    .replace(/^Nifty (\d+)([A-Z])/, "Nifty $1 $2")
    .replace(/^Nifty (Mid|Small)cap(\d)/i, "Nifty $1cap $2")
    .replace(/^Nifty Healthcare Index$/i, "Nifty Healthcare")
    .replace(/\bGROWSECT\b/i, "Growth Sectors")
    .replace(/\s+/g, " ").trim();
}
export const indexSlug = (name: string) => name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function indexGroup(name: string): IndexGroup | null {
  if (LEFT_OUT.test(name)) return null;
  return known.get(name.toLowerCase()) ?? (STYLE.test(name) ? "Styles" : null);
}

export type IndexReading = { name: string; close: number; pe: number | null; pb: number | null; dy: number | null };

const figure = (s: string | undefined) => { const v = Number((s ?? "").trim().replace(/,/g, "")); return s?.trim() && Number.isFinite(v) && v > 0 ? v : null; };

/** One day's file as readings by slug, with the VIX kept apart. */
export function readIndexFile(text: string): { rows: Map<string, IndexReading>; vix: number | null } {
  const rows = new Map<string, IndexReading>();
  let vix: number | null = null;
  const lines = text.split(/\r?\n/);
  const head = (lines[0] ?? "").split(",").map((h) => h.trim().toLowerCase());
  const at = (name: string) => head.indexOf(name);
  const [iName, iClose, iPe, iPb, iDy] = [at("index name"), at("closing index value"), at("p/e"), at("p/b"), at("div yield")];
  if (iName < 0 || iClose < 0) return { rows, vix };
  for (const line of lines.slice(1)) {
    const c = line.split(",");
    const close = figure(c[iClose]);
    if (!c[iName] || close === null) continue;
    if (/^india vix$/i.test(c[iName].trim())) { vix = close; continue; }
    const name = indexName(c[iName]);
    if (indexGroup(name)) rows.set(indexSlug(name), { name, close, pe: figure(c[iPe]), pb: figure(c[iPb]), dy: figure(c[iDy]) });
  }
  return { rows, vix };
}

const round = (v: number | null, digits = 6) => (v === null ? null : Number(v.toPrecision(digits)));
const weekOf = (d: string) => Math.floor((Date.parse(d) / 86_400_000 + 3) / 7);

export const emptyIndexFile = (): IndexFile => ({ days: [], weeks: [], rows: {}, vix: { d: [], w: [] } });

/** Adds one session after the ones already held. Days must arrive in order; one that is not newer changes nothing. */
export function addIndexDay(file: IndexFile, day: string, text: string, { daily = true } = {}): boolean {
  // The newest week always ends on the newest day held.
  if (file.weeks.length && day <= file.weeks.at(-1)!) return false;
  const { rows, vix } = readIndexFile(text);
  if (rows.size < 10 || !isFor(day, text, "index date")) return false;
  // The week's own reading moves on until the week is over.
  const sameWeek = file.weeks.length > 0 && weekOf(file.weeks.at(-1)!) === weekOf(day);
  if (sameWeek) file.weeks[file.weeks.length - 1] = day; else file.weeks.push(day);
  if (daily) file.days.push(day);
  for (const [slug, r] of rows) {
    file.rows[slug] ??= { n: r.name, g: indexGroup(r.name)!, d: [], w: [], pe: [], now: { pe: null, pb: null, dy: null } };
  }
  const put = (list: (number | null)[], length: number, v: number | null) => { while (list.length < length) list.push(null); list[length - 1] = v; };
  for (const [slug, row] of Object.entries(file.rows)) {
    const r = rows.get(slug);
    if (r) { row.n = r.name; row.now = { pe: r.pe, pb: r.pb, dy: r.dy }; }
    if (daily) put(row.d, file.days.length, round(r?.close ?? null));
    put(row.w, file.weeks.length, round(r?.close ?? null));
    put(row.pe, file.weeks.length, r?.pe ?? null);
  }
  if (daily) put(file.vix.d, file.days.length, vix);
  put(file.vix.w, file.weeks.length, vix);
  const extra = file.days.length - KEEP_DAYS;
  if (extra > 0) {
    file.days.splice(0, extra);
    for (const row of Object.values(file.rows)) row.d.splice(0, extra);
    file.vix.d.splice(0, extra);
  }
  return true;
}

/* ---------- Arithmetic ---------- */

type Closes = (number | null | undefined)[];
/** Percent change over `steps` readings ending at `end`. */
export function change(closes: Closes, steps: number, end = closes.length - 1): number | null {
  const a = closes[end - steps], b = closes[end];
  return a && b ? (b / a - 1) * 100 : null;
}
const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
const middle = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
/** The last `n` readings up to `end`, or null if any is missing. */
function window(closes: Closes, n: number, end: number): number[] | null {
  if (end - n + 1 < 0) return null;
  const out = closes.slice(end - n + 1, end + 1);
  return out.every((v) => typeof v === "number") ? (out as number[]) : null;
}

export type IndexReturns = { d1: number | null; w1: number | null; m1: number | null; m3: number | null; m6: number | null; y1: number | null };
/** The day a year before the last one held, or the nearest session before it. */
export function yearAgo(days: string[]): number {
  const last = days.at(-1);
  if (!last) return -1;
  const target = `${Number(last.slice(0, 4)) - 1}${last.slice(4)}`;
  let i = days.findIndex((d) => d > target);
  i = i < 0 ? days.length - 1 : i - 1;
  return i;
}
export function returnsOf(file: IndexFile, slug: string): IndexReturns {
  const d = file.rows[slug]?.d ?? [];
  const from = yearAgo(file.days);
  return { d1: change(d, 1), w1: change(d, 5), m1: change(d, 21), m3: change(d, 63), m6: change(d, 126), y1: from >= 0 ? change(d, d.length - 1 - from) : null };
}

/* ---------- What happened next ---------- */

export type Record_ = {
  /** Past readings of this kind. */
  n: number;
  /** Middle result afterwards, in percent. */
  median: number;
  /** Percent of the time the result was above zero (or above the market, for sectors). */
  up: number;
  low: number;
  high: number;
};
/** Too few readings say more about luck than about the measure. */
export const MIN_READINGS = 20;
export function recordOf(results: number[]): Record_ | null {
  if (results.length < MIN_READINGS) return null;
  const s = [...results].sort((a, b) => a - b);
  const at = (q: number) => Number(s[Math.round(q * (s.length - 1))].toFixed(1));
  return { n: s.length, median: Number(middle(s).toFixed(1)), up: Math.round((s.filter((v) => v > 0).length / s.length) * 100), low: at(0.1), high: at(0.9) };
}

/* ---------- Rotation ---------- */

export const MARKET = "nifty-500";
export type Quadrant = "leading" | "weakening" | "lagging" | "improving";
export const QUADRANTS: { id: Quadrant; name: string; means: string }[] = [
  { id: "improving", name: "Improving", means: "Behind the market over six months, ahead of it this month" },
  { id: "leading", name: "Leading", means: "Ahead of the market over six months and this month" },
  { id: "lagging", name: "Lagging", means: "Behind the market over six months and this month" },
  { id: "weakening", name: "Weakening", means: "Ahead of the market over six months, behind it this month" },
];
export const quadrantOf = (x: number, y: number): Quadrant => (x >= 0 ? (y >= 0 ? "leading" : "weakening") : y >= 0 ? "improving" : "lagging");

export type Spot = {
  slug: string;
  name: string;
  /** Six-month return less the market's, in points. */
  x: number;
  /** One-month return less the market's, in points. */
  y: number;
  at: Quadrant;
  /** Where it stood on each of the past weeks, oldest first, ending with now. */
  trail: { x: number; y: number }[];
  /** The quadrant it was in four weeks ago, when that is a different one. */
  from: Quadrant | null;
};

/** The market's own closes stand in for any index's when measuring "ahead of the market". */
const ahead = (closes: Closes, market: Closes, steps: number, end: number) => {
  const a = change(closes, steps, end), b = change(market, steps, end);
  return a === null || b === null ? null : a - b;
};

export function rotation(file: IndexFile, group: IndexGroup, weeksBack = 8): Spot[] {
  const market = file.rows[MARKET]?.d ?? [];
  const end = file.days.length - 1;
  return Object.entries(file.rows).flatMap(([slug, row]) => {
    if (row.g !== group) return [];
    const trail: { x: number; y: number }[] = [];
    for (let k = weeksBack; k >= 0; k--) {
      const x = ahead(row.d, market, 126, end - k * 5), y = ahead(row.d, market, 21, end - k * 5);
      if (x === null || y === null) { trail.length = 0; continue; }
      trail.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
    }
    const now = trail.at(-1);
    if (!now) return [];
    const at = quadrantOf(now.x, now.y);
    const then = trail.at(-5);
    const before = then ? quadrantOf(then.x, then.y) : null;
    return [{ slug, name: row.n, ...now, at, trail, from: before && before !== at ? before : null }];
  }).sort((a, b) => b.y - a.y);
}

export type RotationRecord = { from: string; to: string; any: Record_ | null; by: Partial<Record<Quadrant, Record_ | null>> };
/** How each sector did against the market in the three months after standing in each quadrant. */
export function rotationRecord(file: IndexFile, group: IndexGroup = "Sectors", next = 13): RotationRecord {
  const market = file.rows[MARKET]?.w ?? [];
  const results: Record<Quadrant, number[]> = { leading: [], weakening: [], lagging: [], improving: [] };
  let from = "", to = "";
  for (let i = 26; i + next < file.weeks.length; i++) {
    for (const row of Object.values(file.rows)) {
      if (row.g !== group) continue;
      const x = ahead(row.w, market, 26, i), y = ahead(row.w, market, 4, i), later = ahead(row.w, market, next, i + next);
      if (x === null || y === null || later === null) continue;
      results[quadrantOf(x, y)].push(later);
      from ||= file.weeks[i];
      to = file.weeks[i];
    }
  }
  return { from, to, any: recordOf(Object.values(results).flat()), by: Object.fromEntries(Object.entries(results).map(([q, r]) => [q, recordOf(r)])) };
}

/* ---------- Mood ---------- */

export type MoodPart = { id: "trend" | "high" | "breadth" | "risk" | "vix"; name: string; value: number; says: string; score: number };
export type Mood = { score: number; parts: MoodPart[] };
export type MoodBand = { id: string; name: string; from: number; to: number };
export const MOOD_BANDS: MoodBand[] = [
  { id: "very-fearful", name: "Very fearful", from: 0, to: 20 },
  { id: "fearful", name: "Fearful", from: 20, to: 40 },
  { id: "balanced", name: "Balanced", from: 40, to: 60 },
  { id: "greedy", name: "Greedy", from: 60, to: 80 },
  { id: "very-greedy", name: "Very greedy", from: 80, to: 101 },
];
export const bandOf = (score: number) => MOOD_BANDS.find((b) => score >= b.from && score < b.to)!;

const MEMORY = 104;
type Raw = Record<MoodPart["id"], number>;

/** The five measures on one week, before they are ranked. Null when any of them cannot be worked out. */
function measures(file: IndexFile, i: number): Raw | null {
  const market = file.rows[MARKET]?.w, big = file.rows["nifty-50"]?.w;
  const small = file.rows["nifty-smallcap-250"]?.w;
  if (!market || !big || !small) return null;
  const forty = window(market, 40, i), year = window(market, 52, i);
  const s = change(small, 13, i), b = change(big, 13, i), vix = file.vix.w[i];
  if (!forty || !year || s === null || b === null || !vix) return null;
  let above = 0, n = 0;
  for (const row of Object.values(file.rows)) {
    if (row.g !== "Sectors") continue;
    const own = window(row.w, 40, i);
    if (!own) continue;
    n++;
    if (own[39] > mean(own)) above++;
  }
  if (n < 8) return null;
  return { trend: (market[i]! / mean(forty) - 1) * 100, high: (market[i]! / Math.max(...year) - 1) * 100, breadth: (above / n) * 100, risk: s - b, vix };
}

const pts = (v: number) => `${Math.abs(v).toFixed(1)}%`;
const SAYS: Record<MoodPart["id"], { name: string; says: (v: number) => string }> = {
  trend: { name: "Trend", says: (v) => `The Nifty 500 is ${pts(v)} ${v >= 0 ? "above" : "below"} its 40-week average` },
  high: { name: "Distance from the high", says: (v) => (v > -0.05 ? "The Nifty 500 is at its one-year high" : `The Nifty 500 is ${pts(v)} under its one-year high`) },
  breadth: { name: "How many sectors are rising", says: (v) => `${Math.round(v)}% of sector indices are above their own 40-week average` },
  risk: { name: "Appetite for small companies", says: (v) => `Small companies ${v >= 0 ? "beat" : "trailed"} the Nifty 50 by ${Math.abs(v).toFixed(1)} points over three months` },
  vix: { name: "Expected swings", says: (v) => `India VIX, the market's forecast of its own swings, is at ${v.toFixed(1)}` },
};
const ORDER: MoodPart["id"][] = ["trend", "high", "breadth", "risk", "vix"];

/**
 * Mood for every week that can be worked out. Each measure is ranked against its own past two
 * years (at least one), 0 the most fearful and 100 the greediest, and the five are averaged.
 */
export function moodHistory(file: IndexFile): { week: string; i: number; mood: Mood }[] {
  const raw = file.weeks.map((_, i) => measures(file, i));
  const out: { week: string; i: number; mood: Mood }[] = [];
  raw.forEach((now, i) => {
    if (!now) return;
    const past = raw.slice(Math.max(0, i - MEMORY + 1), i + 1).filter((r): r is Raw => r !== null);
    if (past.length < MEMORY / 2) return;
    const parts = ORDER.map((id): MoodPart => {
      const v = now[id];
      const less = past.filter((p) => p[id] < v).length, same = past.filter((p) => p[id] === v).length;
      const rank = ((less + (same - 1) / 2) / (past.length - 1)) * 100;
      return { id, name: SAYS[id].name, value: v, says: SAYS[id].says(v), score: Math.round(id === "vix" ? 100 - rank : rank) };
    });
    out.push({ week: file.weeks[i], i, mood: { score: Math.round(mean(parts.map((p) => p.score))), parts } });
  });
  return out;
}

export type BandRecord = { from: string; to: string; any: Record_ | null; by: Record<string, Record_ | null> };
/** What the Nifty 500 did in the three months after each mood. */
export function moodRecord(file: IndexFile, history = moodHistory(file), next = 13): BandRecord {
  const market = file.rows[MARKET]?.w ?? [];
  const by: Record<string, number[]> = Object.fromEntries(MOOD_BANDS.map((b) => [b.id, []]));
  const all: number[] = [];
  let from = "", to = "";
  for (const h of history) {
    const later = h.i + next < file.weeks.length ? change(market, next, h.i + next) : null;
    if (later === null) continue;
    by[bandOf(h.mood.score).id].push(later);
    all.push(later);
    from ||= h.week;
    to = h.week;
  }
  return { from, to, any: recordOf(all), by: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, recordOf(v)])) };
}

/* ---------- Valuation ---------- */

export type Valuation = {
  slug: string;
  name: string;
  pe: number;
  /** Percent of past weeks on which it was cheaper than now. */
  place: number;
  low: number;
  mid: number;
  high: number;
  weeks: number;
  pb: number | null;
  dy: number | null;
};
export type PriceBand = "low" | "usual" | "high";
export const priceBand = (place: number): PriceBand => (place < 33.4 ? "low" : place > 66.6 ? "high" : "usual");
export const PRICE_WORDS: Record<PriceBand, string> = { low: "Cheaper than usual", usual: "About its usual price", high: "Dearer than usual" };

const comparablePe = (file: IndexFile, row: IndexRow) => row.pe.map((v, i) => (file.weeks[i] >= PE_FROM ? v : null));

export function valuation(file: IndexFile, slug: string): Valuation | null {
  const row = file.rows[slug];
  const pe = row?.now.pe;
  if (!row || !pe) return null;
  const past = comparablePe(file, row).filter((v): v is number => v !== null);
  // Two years at least, or "usual" means nothing.
  if (past.length < 104) return null;
  return {
    slug, name: row.n, pe,
    place: Math.round((past.filter((v) => v < pe).length / past.length) * 100),
    low: Math.min(...past), mid: Number(middle(past).toFixed(1)), high: Math.max(...past), weeks: past.length, pb: row.now.pb, dy: row.now.dy,
  };
}

/**
 * What an index did in the year after being priced low, usual or high for itself. Each week is
 * judged only against the weeks before it (at least a year of them), as it would have looked then.
 */
export function valuationRecord(file: IndexFile, slugs: string[], next = 52): BandRecord {
  const by: Record<PriceBand, number[]> = { low: [], usual: [], high: [] };
  let from = "", to = "";
  for (const slug of slugs) {
    const row = file.rows[slug];
    if (!row) continue;
    const pe = comparablePe(file, row);
    const past: number[] = [];
    pe.forEach((v, i) => {
      if (v === null) return;
      past.push(v);
      if (past.length < 52 || i + next >= file.weeks.length) return;
      const later = change(row.w, next, i + next);
      if (later === null) return;
      by[priceBand((past.filter((p) => p < v).length / past.length) * 100)].push(later);
      if (!from || file.weeks[i] < from) from = file.weeks[i];
      if (file.weeks[i] > to) to = file.weeks[i];
    });
  }
  return { from, to, any: recordOf([...by.low, ...by.usual, ...by.high]), by: { low: recordOf(by.low), usual: recordOf(by.usual), high: recordOf(by.high) } };
}
