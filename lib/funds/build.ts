// Joins AMFI's files into one list of funds. They share no code: the report has names and
// prices, the price list has codes and names, the cost sheet has names only. A price on a set
// day is nearly a fingerprint, so a plan is found by its price first and its name second.
import type { Cost, PriceRow, Reported } from "./amfi";
import { kindOf, RISKS } from "./kinds";
import type { Fund, FundFile, PriceFile } from "./types";

const SMALL = new Set(["fund", "the", "scheme", "plan", "of", "and", "an", "open", "ended", "formerly", "known", "as", "growth", "option", "direct", "regular", "mutual", "a"]);
const SAME: Record<string, string> = { tracker: "", exchange: "", traded: "etf", advantage: "advantage", midcap: "mid cap", smallcap: "small cap", largecap: "large cap", flexicap: "flexi cap", multicap: "multi cap", bluechip: "large cap", heathcare: "healthcare", balance: "balanced" };
/** Without "(formerly known as …)" and "(existing number of segregated portfolios - 2)". */
const bare = (name: string) => name.replace(/\((?:formerly|existing|erstwhile|an? open|scheme)[^)]*\)?/gi, " ");
export function wordsOf(name: string): Set<string> {
  const flat = bare(name).toLowerCase().replace(/&/g, " and ").replace(/nifty(?=[a-z])/g, "nifty ").replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").split(" ").map((w) => SAME[w] ?? w).join(" ");
  return new Set(flat.split(" ").filter((w) => w && !SMALL.has(w)));
}
/** 1 when both names hold the same words, 0 when they share none. */
export function alike(a: Set<string>, b: Set<string>): number {
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return both / Math.max(1, a.size + b.size - both);
}
const said = (r: PriceRow) => `${bare(r.name)} ${r.plan} ${r.option}`.toLowerCase();
/** A plan that hands its gains out. "Dividend Yield Fund" is a name and not a payout, and an ETF has one plan whatever it is called. */
export const paysOut = (r: PriceRow) => { const s = said(r).replace(/stable dividend|dividend (?:yield|leaders|opportunit\w*|aristocrats)/g, ""); return /segregated/.test(s) || (!/\betf\b|exchange traded/.test(s) && /idcw|dividend|payout|reinvest|income distribution|\bbonus\b/.test(s)); };
export const isDirect = (r: PriceRow) => /direct/.test(said(r));

/** The growth plan with this price whose name fits best, or null when none is close enough. */
export function planFor(name: Set<string>, price: number | null, direct: boolean, byPrice: Map<string, PriceRow[]>, byWord: PriceRow[], misfiled = false): PriceRow | null {
  const pool = price === null ? byWord : byPrice.get(price.toFixed(2)) ?? [];
  let best: PriceRow | null = null, most = 0;
  for (const r of pool) {
    if ((!misfiled && paysOut(r)) || (price !== null && Math.abs(r.price - price) > 0.006)) continue;
    const theirs = wordsOf(r.name), fit = alike(name, theirs), exact = price !== null && Math.abs(r.price - price) < 0.00006;
    // Renamed since: the same price to four places in the same house is the same scheme.
    if (fit < (exact && [...name][0] === [...theirs][0] ? 0.4 : 0.5)) continue;
    // A growth plan AMFI has listed as one that pays out: only the very same name, plan and price will do.
    if (misfiled && (fit < 0.95 || !exact || isDirect(r) !== direct)) continue;
    const score = fit + (isDirect(r) === direct ? 0.4 : 0) + (/growth|cumulative/.test(said(r)) ? 0.2 : 0) + (exact ? 0.3 : 0);
    if (score > most) { most = score; best = r; }
  }
  return best;
}

export const slug = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
/** AMFI's names shout in places: "360 ONE FLEXICAP FUND". */
export const tidy = (n: string) => bare(n).replace(/\((?:MO\w+[^)]*|[A-Z0-9]*[A-Z]{3,}[A-Z0-9]*|the scheme[^)]*)\)/g, "").replace(/NIfty/g, "Nifty").replace(/Mutli/g, "Multi").replace(/\s+/g, " ").replace(/\s*-\s*Growth$/i, "").replace(/\bMacrh\b/, "March").replace(/\b[A-Z]{5,}\b/g, (w) => (/^(CRISIL|NASDAQ|ICICI|PPFAS)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).trim();
/** The cost sheet spells some names its own way, so the closest one of the same house will do. */
function costOf(words: Set<string>, named: Map<string, Cost>, sheet: [Set<string>, Cost][]): Cost | undefined {
  const same = named.get([...words].sort().join(" "));
  if (same) return same;
  let best: Cost | undefined, most = 0.74;
  for (const [w, c] of sheet) { if ([...w][0] !== [...words][0]) continue; const fit = alike(words, w); if (fit > most) { most = fit; best = c; } }
  // "Series 58" is not "Series 60": every number has to be the same.
  return best && [...words].filter((w) => /\d/.test(w)).every((w) => wordsOf(best!.name).has(w)) ? best : undefined;
}
const round = (v: number | null, places = 2) => (v === null ? null : Math.round(v * 10 ** places) / 10 ** places);

export function joinFunds({ report, onDay, codes, costs, was, day, builtAt }: { report: Reported[]; /** Prices on the report's day. */ onDay: PriceRow[]; /** Today's list, for the fund house behind each code. */ codes: PriceRow[]; costs: Cost[]; was: FundFile | null; day: string; builtAt: number }): { file: FundFile; left: { name: string; why: string }[] } {
  const byPrice = new Map<string, PriceRow[]>(), house = new Map(codes.map((r) => [r.code, r.house]));
  for (const r of onDay) for (const p of [r.price, r.price - 0.005, r.price + 0.005]) { const k = p.toFixed(2), list = byPrice.get(k) ?? []; if (!list.includes(r)) byPrice.set(k, [...list, r]); }
  const named = new Map<string, Cost>(costs.map((c) => [[...wordsOf(c.name)].sort().join(" "), c])), sheet = costs.map((c): [Set<string>, Cost] => [wordsOf(c.name), c]);
  const kept = new Map(was?.funds.flatMap((f) => [f.d, f.r].flatMap((c) => (c ? [[c, f] as const] : []))) ?? []), used = new Set<string>(), left: { name: string; why: string }[] = [], funds: Fund[] = [], taken = new Set<string>();
  for (const x of report) {
    const words = wordsOf(x.name), d = x.direct === null ? null : planFor(words, x.direct, true, byPrice, []) ?? planFor(words, x.direct, true, byPrice, [], true), r = x.regular === null ? null : planFor(words, x.regular, false, byPrice, []);
    const k = kindOf(x.heading, x.name, x.against), code = d?.code ?? r?.code;
    if (!code) { left.push({ name: x.name, why: "no price with that name" }); continue; }
    if (!k) { left.push({ name: x.name, why: `no kind for ${x.heading}` }); continue; }
    if (taken.has(code)) { left.push({ name: x.name, why: "listed twice" }); continue; }
    taken.add(code);
    const old = kept.get(code) ?? (r ? kept.get(r.code) : undefined), cost = costOf(words, named, sheet), base = old?.id ?? slug(x.name);
    let id = base;
    for (let i = 2; used.has(id); i++) id = `${base}-${i}`;
    used.add(id);
    // An ETF has one plan, which AMFI's report may put under either.
    const one = !d || !r || d.code === r.code;
    funds.push({
      id, n: tidy(x.name), h: (house.get(code) ?? old?.h ?? "").replace(/\s*Mutual Fund$/i, "").trim(), k,
      ...(d && { d: d.code, p: d.price }), ...(r && (!one || !d) && { r: r.code, pr: r.price }), day: x.day, b: x.against,
      risk: Math.max(0, RISKS.findIndex((n) => n.toLowerCase() === x.risk.trim().toLowerCase())), size: round(x.size, 1),
      yd: (d ? x.yd : x.yr).map((v) => round(v)) as Fund["yd"], yr: x.yr.map((v) => round(v)) as Fund["yr"], yb: x.yb.map((v) => round(v)) as Fund["yb"],
      ...((cost?.direct ?? old?.cd) && { cd: cost?.direct ?? old!.cd }), ...((cost?.regular ?? old?.cr) && { cr: cost?.regular ?? old!.cr }), ...(old?.from && { from: old.from }),
    });
  }
  const costsOn = costs.reduce((a, c) => (c.day > a ? c.day : a), was?.costsOn ?? "");
  return { file: { builtAt, day, costsOn, funds: funds.sort((a, b) => (b.size ?? 0) - (a.size ?? 0)) }, left };
}

/** The plan whose history we keep: the direct one, or the only one. */
export const mainCode = (f: Fund) => f.d ?? f.r!;
/** One figure for every four digits that matter, so the file stays small. */
const short = (p: number) => Number(p.toPrecision(6));
export function addPrices(file: PriceFile, day: string, prices: Map<string, number>, funds: Fund[]): PriceFile {
  const at = file.days.findIndex((d) => d >= day), here = at < 0 ? file.days.length : at, fresh = file.days[here] !== day;
  const days = fresh ? [...file.days.slice(0, here), day, ...file.days.slice(here)] : file.days, rows: PriceFile["rows"] = {};
  for (const f of funds) {
    const old = file.rows[f.id], p = short(prices.get(mainCode(f)) ?? 0), full: number[] = new Array(days.length).fill(0);
    if (old) for (let i = 1; i < old.length; i++) { const was = old[0] + i - 1; full[fresh && was >= here ? was + 1 : was] = old[i]; }
    if (p) full[here] = p;
    const start = full.findIndex((v) => v > 0);
    if (start >= 0) { let end = full.length; while (!full[end - 1]) end--; rows[f.id] = [start, ...full.slice(start, end)]; }
  }
  return { days, rows };
}
/** Keeps month-ends for good and one price a week for the last year, whatever was added in between. */
export function thin(file: PriceFile): PriceFile {
  const last = file.days.at(-1) ?? "", yearAgo = last && new Date(Date.parse(last) - 372 * 86_400_000).toISOString().slice(0, 10);
  const week = (d: string) => Math.floor((Date.parse(d) / 86_400_000 + 3) / 7), keep = file.days.map((d, i) => { const next = file.days[i + 1]; return !next || next.slice(0, 7) !== d.slice(0, 7) || (d >= yearAgo && week(next) !== week(d)); });
  if (keep.every(Boolean)) return file;
  const rows: PriceFile["rows"] = {}, to = keep.map((k, i) => (k ? keep.slice(0, i).filter(Boolean).length : -1)), n = keep.filter(Boolean).length;
  for (const [id, row] of Object.entries(file.rows)) {
    const full: number[] = new Array(n).fill(0);
    for (let i = 1; i < row.length; i++) if (keep[row[0] + i - 1]) full[to[row[0] + i - 1]] = row[i];
    const start = full.findIndex((v) => v > 0);
    if (start >= 0) { let end = n; while (!full[end - 1]) end--; rows[id] = [start, ...full.slice(start, end)]; }
  }
  return { days: file.days.filter((_, i) => keep[i]), rows };
}
const UNITS = [2, 5, 10, 20, 50, 100, 1000];
/** A unit split into ten is no loss. Prices before one are brought in line, the same way as for shares. Only ETFs split into
    two: a plain fund that halves has really halved, as one credit fund did in 2019. */
export function evenOut(prices: number[], etf: boolean): number[] {
  const out = [...prices], units = etf ? UNITS : UNITS.filter((u) => u >= 10);
  let times = 1;
  for (let i = out.length - 1; i > 0; i--) {
    const now = prices[i], before = prices[i - 1];
    if (now && before) {
      // Our days are a month apart, so the price moves by itself as well: the larger the split, the surer it is one.
      const nearest = (x: number) => (x > 1.8 ? units.filter((u) => Math.abs(Math.log(x / u)) < (u > 2 ? 0.34 : 0.1)).sort((a, b) => Math.abs(Math.log(x / a)) - Math.abs(Math.log(x / b)))[0] : undefined), down = before / now, n = nearest(down), m = nearest(1 / down);
      if (n) times /= n; else if (m) times *= m;
    }
    out[i - 1] = short(before * times);
  }
  return out;
}
const back = (day: string, years: number) => `${Number(day.slice(0, 4)) - years}${day.slice(4)}`;
/** How far our own return may be from AMFI's. Our days are a week or a month apart, theirs are exact. */
const FAR: [at: 1 | 2 | 3, years: number, points: number][] = [[1, 3, 2.5], [2, 5, 1.6], [3, 10, 1.3]];
/** Keeps only the prices that tell the fund's own story. Splits are evened out. A fund that pays its interest out every day has a
    price that never moves, so it has none. After a merger the older prices can belong to another scheme: they go when they
    disagree with the return AMFI publishes. */
export function settle(file: PriceFile, funds: Fund[]): PriceFile {
  const rows: PriceFile["rows"] = {};
  for (const f of funds) {
    const row = file.rows[f.id];
    if (!row) continue;
    const etf = f.k.startsWith("etf-") || /etf|exchange traded/i.test(f.n), p = evenOut(row.slice(1), etf), real = p.filter(Boolean);
    if (real.length > 26 && Math.max(...real) / Math.min(...real) < 1.01) continue;
    let from = 0;
    for (const [at, years, points] of FAR) {
      const theirs = f.yd[at], want = back(f.day, years);
      if (theirs === null) continue;
      let i = file.days.findIndex((d) => d >= want) - row[0];
      if (i < 0) break;
      while (i < p.length && !p[i]) i++;
      const gap = (Date.parse(f.day) - Date.parse(file.days[row[0] + i])) / (365.25 * 86_400_000), ours = ((p.at(-1)! / p[i]) ** (1 / gap) - 1) * 100;
      if (Math.abs(ours - theirs) > points) { const keep = back(f.day, FAR.filter((x) => x[1] < years).at(-1)?.[1] ?? 1); from = Math.max(0, file.days.findIndex((d) => d >= keep) - row[0]); break; }
    }
    rows[f.id] = [row[0] + from, ...p.slice(from)];
  }
  return { days: file.days, rows };
}
