// What the fund pages say, worked out from prices and AMFI's report. Arithmetic only.
import { GROUPS, KIND, KINDS } from "./kinds";
import type { Fund, FundFile, GroupId, KindId, PriceFile, Years } from "./types";

export const SPANS = [1, 3, 5, 10] as const;
export type Span = (typeof SPANS)[number];
export const at = (y: Span) => SPANS.indexOf(y) as 0 | 1 | 2 | 3;
export const median = (list: number[]): number | null => { if (!list.length) return null; const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const have = (list: (number | null | undefined)[]) => list.filter((v): v is number => typeof v === "number");

/** What a year costs in the plan whose returns we show: the direct one, or the only one. */
export const costOf = (f: Fund): number | null => (f.d ? f.cd ?? (f.r ? null : f.cr ?? null) : f.cr ?? f.cd) ?? null;
export const priceOf = (f: Fund) => f.p ?? f.pr ?? null;
/** A fund's first purchases cost it money too, and in its first months the yearly figure still carries them. */
export const isNew = (f: Fund) => !!f.from && Date.parse(f.day) - Date.parse(f.from) < 150 * 86_400_000;
/** AMFI's list files some direct plans wrongly, and then only the regular one can be followed. ETFs have one plan by nature. */
export const regularOnly = (f: Fund) => !f.d && f.cd !== undefined && !/etf|exchange traded|bees/i.test(f.n);
/** The two plans, when a fund has both and we know what each charges. */
export const twoCosts = (f: Fund) => (f.d && f.r && f.cd !== undefined && f.cr !== undefined && f.cr > f.cd ? { direct: f.cd, regular: f.cr } : null);

/** "NIFTY200 Momentum 30 TRI" and "Nifty 200 Momentum 30 Index (TRI)" are one index. The key is also its address on this site, where it has a page. */
export function trackOf(against: string): { key: string; name: string } | null {
  const name = against.replace(/\([^)]*\)|\btotal returns? index\b|\btri\b/gi, " ").replace(/\bnifty\s*(?=\d)/gi, "Nifty ").replace(/\bnifty\b/gi, "Nifty").replace(/\bsensex\b/gi, "Sensex").replace(/\bindex\b\s*$/i, "").replace(/\s*-\s*$/, "").replace(/\s+/g, " ").trim().replace(/\s*\bindex$/i, "");
  const key = name.toLowerCase().replace(/&/g, " and ").replace(/\bequal weighted\b/g, "equal weight").replace(/low\s*-\s*volatility/g, "low volatility").replace(/\bindex\b/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(/^nifty50-/, "nifty-50-");
  return key.length > 2 ? { key, name } : null;
}
/** Kinds so mixed that only funds measured against the same thing can be compared. */
const MIXED = new Set<KindId>(["sector", "overseas", "fund-of-funds", "index-shares", "etf-shares", "index-bonds", "etf-bonds", "fixed-term"]);
export const isIndex = (f: Fund) => KIND[f.k].group === "index";
/** Those it can fairly be set beside, itself included. Null when there are fewer than four. */
export function peersOf(f: Fund, all: Fund[]): { list: Fund[]; what: string } | null {
  const track = trackOf(f.b), list = all.filter((x) => (MIXED.has(f.k) ? track && (isIndex(f) ? isIndex(x) : x.k === f.k) && trackOf(x.b)?.key === track.key : x.k === f.k));
  if (list.length < 4) return null;
  const kind = KIND[f.k].name;
  return { list, what: isIndex(f) ? `funds and ETFs that follow the ${track!.name}` : MIXED.has(f.k) ? `${kind.toLowerCase()} funds measured against the ${track!.name}` : kindWords(f.k) };
}
/** "large cap funds", "Gold funds and ETFs". */
export const kindWords = (k: KindId) => { const n = KIND[k].name; return /ETFs|funds|plans/i.test(n) ? n : k === "gold" || k === "silver" ? `${n.toLowerCase()} funds and ETFs` : k === "elss" ? "ELSS tax saver funds" : k === "banking-psu" ? "Banking and PSU funds" : k === "children" ? "children's funds" : `${n.toLowerCase()} funds`; };

/** 1 is the highest return. Null without enough years behind it. */
export function rankOf(f: Fund, list: Fund[], span: Span): { at: number; of: number } | null {
  const i = at(span), mine = f.yd[i], all = have(list.map((x) => x.yd[i]));
  return mine === null || all.length < 4 ? null : { at: all.filter((v) => v > mine).length + 1, of: all.length };
}
export const middle = (list: Fund[]): Years => SPANS.map((_, i) => { const v = have(list.map((f) => f.yd[i])); return v.length >= 4 ? median(v) : null; }) as Years;
/** Of the funds a manager runs, how many did better than what they measure themselves against. Only those still open are counted, and the ones that closed had mostly done badly. */
export function ahead(list: Fund[], span: Span): { ahead: number; of: number } {
  const i = at(span), both = list.filter((f) => f.yd[i] !== null && f.yb[i] !== null);
  return { ahead: both.filter((f) => f.yd[i]! > f.yb[i]!).length, of: both.length };
}

/* ---------- From prices ---------- */

export type Series = { days: string[]; prices: number[] };
export function seriesOf(file: PriceFile, id: string): Series | null {
  const row = file.rows[id];
  if (!row) return null;
  const days: string[] = [], prices: number[] = [];
  for (let i = 1; i < row.length; i++) if (row[i]) { days.push(file.days[row[0] + i - 1]); prices.push(row[i]); }
  return prices.length > 1 ? { days, prices } : null;
}
/** The last price of each month, the newest day included. */
export function monthly(s: Series): Series {
  const keep = s.days.map((d, i) => i === s.days.length - 1 || s.days[i + 1].slice(0, 7) !== d.slice(0, 7));
  return { days: s.days.filter((_, i) => keep[i]), prices: s.prices.filter((_, i) => keep[i]) };
}
const back = (day: string, years: number) => { const d = new Date(Date.parse(day)); d.setUTCFullYear(d.getUTCFullYear() - years); return d.toISOString().slice(0, 10); };
/** The day `years` ago, or null when the prices do not reach that far. A month's slack, because we keep month-ends. */
function startAt(s: Series, years: number): number | null {
  const want = back(s.days.at(-1)!, years), i = s.days.findIndex((d) => d >= want);
  return i < 0 || Date.parse(s.days[0]) > Date.parse(want) + 31 * 86_400_000 ? null : Math.max(0, i > 0 && Date.parse(want) - Date.parse(s.days[i - 1]) < Date.parse(s.days[i]) - Date.parse(want) ? i - 1 : i);
}
/** ₹1 put in every month, at each month-end, for so many years. */
export function sipMade(full: Series, years: number): { put: number; worth: number } | null {
  const s = monthly(full), n = years * 12, first = s.prices.length - 1 - n;
  if (first < 0) return null;
  let units = 0;
  for (let i = first; i < s.prices.length - 1; i++) units += 1 / s.prices[i];
  return { put: n, worth: units * s.prices.at(-1)! };
}
/** What ₹1 put in so many years ago became, and on the way. */
export function onceMade(s: Series, years: number): { worth: number; path: number[]; from: string } | null {
  const i = startAt(s, years);
  if (i === null) return null;
  const path = s.prices.slice(i).map((p) => p / s.prices[i]);
  return { worth: path.at(-1)!, path, from: s.days[i] };
}
/** Whole calendar years, the present one so far, and a first part of a year left out. */
export function yearsOf(full: Series): { year: number; change: number; soFar?: boolean }[] {
  const s = monthly(full), ends = s.days.flatMap((d, i) => (d.slice(5, 7) === "12" || i === s.days.length - 1 ? [{ year: Number(d.slice(0, 4)), price: s.prices[i], whole: d.slice(5, 7) === "12" && d.slice(8) > "25" }] : []));
  return ends.slice(1).map((e, i) => ({ year: e.year, change: (e.price / ends[i].price - 1) * 100, ...(!e.whole && { soFar: true }) })).filter((e, i) => e.year === ends[i].year + 1);
}
/** The deepest fall from a high, between the days we have. `back` is when it was made good. */
export function worstFall(s: Series): { change: number; from: string; low: string; back: string | null } | null {
  let high = 0, best = { change: 0, h: 0, l: 0 };
  s.prices.forEach((p, i) => { if (p > s.prices[high]) high = i; const c = p / s.prices[high] - 1; if (c < best.change) best = { change: c, h: high, l: i }; });
  if (best.change > -0.0005) return null;
  const again = s.prices.findIndex((p, i) => i > best.l && p >= s.prices[best.h]);
  return { change: best.change * 100, from: s.days[best.h], low: s.days[best.l], back: again < 0 ? null : s.days[again] };
}
/** Every stretch of so many years, begun at each month-end. Percent a year. */
export function stretches(full: Series, years: number): { low: number; mid: number; high: number; lost: number; of: number } | null {
  const s = monthly(full), n = years * 12, all: number[] = [];
  for (let i = 0; i + n < s.prices.length; i++) all.push(((s.prices[i + n] / s.prices[i]) ** (1 / years) - 1) * 100);
  return all.length < 12 ? null : { low: Math.min(...all), mid: median(all)!, high: Math.max(...all), lost: all.filter((v) => v < 0).length, of: all.length };
}

/* ---------- The whole list, looked at once ---------- */

export type HouseRow = { slug: string; name: string; count: number; size: number };
export type KindRow = { id: KindId; name: string; group: GroupId; holds: string; count: number; mid: Years; cost: number | null; ahead: { ahead: number; of: number } };
export type Track = { key: string; name: string; funds: Fund[] };
export type Book = { day: string; costsOn: string; funds: Fund[]; byId: Map<string, Fund>; kinds: KindRow[]; houses: HouseRow[]; tracks: Map<string, Track> };
export const slugOf = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function bookOf(file: FundFile): Book {
  const houses = new Map<string, HouseRow>(), tracks = new Map<string, Track>();
  for (const f of file.funds) {
    const slug = slugOf(f.h), h = houses.get(slug) ?? { slug, name: f.h, count: 0, size: 0 };
    h.count++; h.size += f.size ?? 0; houses.set(slug, h);
    const t = isIndex(f) ? trackOf(f.b) : null;
    if (t) { const held = tracks.get(t.key) ?? { ...t, funds: [] }; held.funds.push(f); tracks.set(t.key, held); }
  }
  const kinds = KINDS.flatMap((k): KindRow[] => {
    const list = file.funds.filter((f) => f.k === k.id);
    return list.length ? [{ id: k.id, name: k.name, group: k.group, holds: k.holds, count: list.length, mid: middle(list), cost: median(have(list.map(costOf))), ahead: ahead(list, 5) }] : [];
  });
  return { day: file.day, costsOn: file.costsOn, funds: file.funds, byId: new Map(file.funds.map((f) => [f.id, f])), kinds, houses: [...houses.values()].sort((a, b) => b.size - a.size), tracks };
}
export const groupList = (book: Book, g: GroupId) => book.funds.filter((f) => KIND[f.k].group === g);
export const groupsOf = (book: Book) => GROUPS.map((g) => ({ ...g, count: groupList(book, g.id).length }));

/** The fund others are set beside: the largest plain Nifty 50 index fund with ten years of prices. Anyone could have had it. */
export const YARDSTICK = "uti-nifty-50-index-fund";
export type Made = { put: number; fund: number; nifty: number | null; kind: number | null };
/** What ₹1 a month, and ₹1 once, became in this fund, in the yardstick and in the middle fund of its peers. */
export function madeBy(prices: PriceFile, f: Fund, peers: Fund[]): { sip: Partial<Record<Span, Made>>; once: Partial<Record<Span, Made & { path: number[]; from: string }>> } {
  const mine = seriesOf(prices, f.id), nifty = seriesOf(prices, YARDSTICK), others = peers.flatMap((p) => (p.id === f.id ? [] : seriesOf(prices, p.id) ?? []));
  const sip: Partial<Record<Span, Made>> = {}, once: Partial<Record<Span, Made & { path: number[]; from: string }>> = {};
  if (!mine) return { sip, once };
  for (const y of SPANS) {
    const a = sipMade(mine, y), b = onceMade(mine, y), mid = (work: (s: Series) => number | undefined) => { const v = have(others.map(work)); return v.length >= 3 ? median(v) : null; };
    if (a) sip[y] = { put: a.put, fund: a.worth, nifty: nifty && f.id !== YARDSTICK ? sipMade(nifty, y)?.worth ?? null : null, kind: mid((s) => sipMade(s, y)?.worth) };
    if (b) once[y] = { put: 1, fund: b.worth, nifty: nifty && f.id !== YARDSTICK ? onceMade(nifty, y)?.worth ?? null : null, kind: mid((s) => onceMade(s, y)?.worth), from: b.from, path: b.path.length > 100 ? Array.from({ length: 100 }, (_, i) => b.path[Math.round((i / 99) * (b.path.length - 1))]) : b.path };
  }
  return { sip, once };
}

/* ---------- Links to the ownership pages ---------- */

const OWNS: Record<string, string> = { ppfas: "parag-parikh", "kotak-mahindra": "kotak", invesco: "invesco-india", "360-one": "360-one" };
/** The name this house has in companies' ownership filings (lib/owners.ts), and the other way round. */
export const ownerSlugOf = (house: string) => `${OWNS[house] ?? house}-mutual-fund`;
export const houseOfOwner = (book: Book, owner: string) => book.houses.find((h) => ownerSlugOf(h.slug) === owner) ?? null;
