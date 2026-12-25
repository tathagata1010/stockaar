// Futures and options, worked out from three files NSE publishes after every close: every
// contract traded, who holds how many, and what foreign and Indian funds bought. Futures are
// read for what they say about the market. Nothing here suggests trading them.
import { recordOf, type Record_ } from "./index-days";

/** Foreign funds, Indian funds, brokers trading their own money, and everyone else. */
export const PEOPLE = ["fii", "dii", "pro", "client"] as const;
export type Who = (typeof PEOPLE)[number];
/** Contracts on a rise and on a fall, in index futures. */
export type Sides = [rise: number, fall: number];
/** The nearest monthly options of one stock or index. */
export type Range = { /** Expiry. */ e: string; /** Puts held for each 100 calls. */ pc: number; /** Strikes with the most calls and puts held. */ hi: number; lo: number };
export type FundDay = { day: string; fii: [bought: number, sold: number]; dii: [bought: number, sold: number] };
export type FuturesFile = {
  /** The sessions held for stocks, oldest first. */
  days: string[];
  /** Shares in open futures contracts, one for each of `days`, in units of 1,000. */
  oi: Record<string, (number | null)[]>;
  /** What the share itself cost. */
  px: Record<string, (number | null)[]>;
  ranges: Record<string, Range>;
  /** Open calls and puts by strike, in units of 1,000. */
  chains: Record<string, { e: string; at: number; rows: [strike: number, calls: number, puts: number][] }>;
  people: { days: string[]; d: Record<Who, Sides[]>; weeks: string[]; /** Rises among each 100 bets. */ w: Record<Who, number[]> };
  /** Money, in ₹ crore, for as many days as have been collected. */
  funds: FundDay[];
};
export const INDEX_NAMES: Record<string, string> = { NIFTY: "Nifty 50", BANKNIFTY: "Bank Nifty" };
export const KEEP_STOCKS = 30, KEEP_PEOPLE = 252;
export const emptyFutures = (): FuturesFile => ({ days: [], oi: {}, px: {}, ranges: {}, chains: {}, people: { days: [], d: { fii: [], dii: [], pro: [], client: [] }, weeks: [], w: { fii: [], dii: [], pro: [], client: [] } }, funds: [] });

export type Contracts = { day: string; stocks: Map<string, { oi: number; px: number }>; ranges: Record<string, Range>; chains: FuturesFile["chains"] };
/** The day's contracts. The monthly expiry is read from the file, as the one stock futures end on: NSE has moved its weekday before. */
export function readContracts(text: string): Contracts | null {
  const lines = text.split(/\r?\n/), head = lines[0].split(","), col = (n: string) => head.indexOf(n);
  const [d, kind, sym, exp, strike, type, under, open] = ["TradDt", "FinInstrmTp", "TckrSymb", "XpryDt", "StrkPric", "OptnTp", "UndrlygPric", "OpnIntrst"].map(col);
  if ([d, kind, sym, exp, strike, type, under, open].some((i) => i < 0)) return null;
  const rows = lines.slice(1).filter(Boolean).map((l) => l.split(","));
  const day = rows[0]?.[d];
  if (!day) return null;
  const stocks: Contracts["stocks"] = new Map(), ends = new Set<string>();
  for (const r of rows) if (r[kind] === "STF") {
    ends.add(r[exp]);
    const had = stocks.get(r[sym]), oi = Number(r[open]) || 0;
    if (had) had.oi += oi; else stocks.set(r[sym], { oi, px: Number(r[under]) });
  }
  // On the last day of a contract its options are over, so the month after is read.
  const near = [...ends].sort().find((e) => e > day);
  if (!near) return null;
  const books = new Map<string, { at: number; rows: Map<number, [number, number]> }>();
  for (const r of rows) {
    if (r[exp] !== near || (r[kind] !== "STO" && !(r[kind] === "IDO" && r[sym] in INDEX_NAMES))) continue;
    const book = books.get(r[sym]) ?? { at: Number(r[under]), rows: new Map() }, k = Number(r[strike]), at = book.rows.get(k) ?? [0, 0];
    at[r[type] === "CE" ? 0 : 1] += Number(r[open]) || 0;
    book.rows.set(k, at); books.set(r[sym], book);
  }
  const ranges: Contracts["ranges"] = {}, chains: Contracts["chains"] = {};
  for (const [s, book] of books) {
    const list = [...book.rows].map(([k, [c, p]]) => [k, c, p] as [number, number, number]).sort((a, b) => a[0] - b[0]);
    const calls = list.reduce((a, r) => a + r[1], 0), puts = list.reduce((a, r) => a + r[2], 0);
    if (!calls || !puts) continue;
    // The most calls above the price and the most puts below it: bets far on the other side say little about where it is expected to stay.
    const above = list.filter((r) => r[0] >= book.at), below = list.filter((r) => r[0] <= book.at);
    if (!above.length || !below.length) continue;
    ranges[s] = { e: near, pc: Math.round((puts / calls) * 100), hi: above.reduce((a, r) => (r[1] > a[1] ? r : a))[0], lo: below.reduce((a, r) => (r[2] > a[2] ? r : a))[0] };
    if (s in INDEX_NAMES) chains[s] = { e: near, at: book.at, rows: list.filter((r) => Math.abs(r[0] / book.at - 1) < 0.1).map(([k, c, p]) => [k, Math.round(c / 1000), Math.round(p / 1000)]) };
  }
  return { day, stocks, ranges, chains };
}

/** Who holds how many index futures. Null when the file is not for `day`. */
export function readPeople(text: string, day: string): Record<Who, Sides> | null {
  const on = /as on\s+([A-Za-z]{3} \d{1,2}, ?\d{4})/.exec(text)?.[1];
  if (!on || new Date(`${on} UTC`).toISOString().slice(0, 10) !== day) return null;
  const out: Partial<Record<Who, Sides>> = {};
  for (const line of text.split(/\r?\n/)) {
    const c = line.split(","), who = c[0].trim().toLowerCase() as Who;
    if (PEOPLE.includes(who) && Number(c[1]) + Number(c[2]) > 0) out[who] = [Number(c[1]), Number(c[2])];
  }
  return PEOPLE.every((w) => out[w]) ? (out as Record<Who, Sides>) : null;
}
export const riseOf = ([rise, fall]: Sides) => (rise / (rise + fall)) * 100;

type RawFund = { category?: string; date?: string; buyValue?: string; sellValue?: string };
/** NSE's own table of the day, in ₹ crore. */
export function readFunds(rows: unknown): FundDay | null {
  if (!Array.isArray(rows)) return null;
  const of = (want: RegExp) => (rows as RawFund[]).find((r) => want.test(r.category ?? "")), f = of(/^FII/i), d = of(/^DII/i);
  const day = f?.date && new Date(`${f.date.replace(/-/g, " ")} UTC`);
  const pair = (r?: RawFund): [number, number] => [Number(r?.buyValue), Number(r?.sellValue)];
  const fii = pair(f), dii = pair(d);
  return day && !Number.isNaN(+day) && f?.date === d?.date && [...fii, ...dii].every((n) => n > 0) ? { day: day.toISOString().slice(0, 10), fii, dii } : null;
}

/** Adds a day. The file is changed in place; false when it holds that day already. */
export function addContracts(file: FuturesFile, c: Contracts): boolean {
  if (c.day <= (file.days.at(-1) ?? "")) return false;
  file.days.push(c.day);
  const n = file.days.length;
  for (const s of new Set([...Object.keys(file.oi), ...c.stocks.keys()])) {
    const oi = (file.oi[s] ??= []), px = (file.px[s] ??= []), now = c.stocks.get(s);
    while (oi.length < n - 1) { oi.push(null); px.push(null); }
    // A split or bonus changes the number of shares in every contract, so the days before it cannot be compared.
    const before = px.findLast((v) => v !== null);
    if (now && before && (now.px / before < 0.66 || now.px / before > 1.5)) { oi.fill(null); px.fill(null); }
    oi.push(now ? Math.round(now.oi / 1000) : null); px.push(now ? now.px : null);
    if (n > KEEP_STOCKS) { oi.splice(0, n - KEEP_STOCKS); px.splice(0, n - KEEP_STOCKS); }
    if (oi.every((v) => v === null)) { delete file.oi[s]; delete file.px[s]; }
  }
  if (n > KEEP_STOCKS) file.days.splice(0, n - KEEP_STOCKS);
  file.ranges = c.ranges; file.chains = c.chains;
  return true;
}
const weekOf = (d: string) => Math.floor((Date.parse(d) / 86_400_000 + 3) / 7);
export function addPeople(file: FuturesFile, day: string, p: Record<Who, Sides>, { daily = true } = {}): boolean {
  const f = file.people;
  if (day <= (f.weeks.at(-1) ?? "")) return false;
  const same = f.weeks.length > 0 && weekOf(f.weeks.at(-1)!) === weekOf(day);
  if (same) f.weeks[f.weeks.length - 1] = day; else f.weeks.push(day);
  if (daily) f.days.push(day);
  const extra = Math.max(0, f.days.length - KEEP_PEOPLE);
  for (const w of PEOPLE) {
    const v = Math.round(riseOf(p[w]) * 10) / 10;
    if (same) f.w[w][f.w[w].length - 1] = v; else f.w[w].push(v);
    if (daily) { f.d[w].push(p[w]); f.d[w].splice(0, extra); }
  }
  f.days.splice(0, extra);
  return true;
}
export function addFunds(file: FuturesFile, f: FundDay): boolean {
  if (f.day <= (file.funds.at(-1)?.day ?? "")) return false;
  file.funds.push(f);
  file.funds.splice(0, Math.max(0, file.funds.length - KEEP_PEOPLE));
  return true;
}

/** What futures traders did, read from the price and the number of open contracts together. */
export type Move = "buyers-in" | "sellers-in" | "sellers-out" | "buyers-out";
export const MOVES: { id: Move; name: string; means: string; good: boolean }[] = [
  { id: "buyers-in", name: "New buyers", means: "Price up, more contracts open: new money came in expecting a rise", good: true },
  { id: "sellers-out", name: "Sellers leaving", means: "Price up, fewer contracts open: people who had bet on a fall were closing", good: true },
  { id: "sellers-in", name: "New sellers", means: "Price down, more contracts open: new money came in expecting a fall", good: false },
  { id: "buyers-out", name: "Buyers leaving", means: "Price down, fewer contracts open: people who had bet on a rise were closing", good: false },
];
export type Placed = { s: string; /** Change in price and in open contracts, percent. */ p: number; o: number; move: Move };
export const moveOf = (p: number, o: number): Move => (p >= 0 ? (o >= 0 ? "buyers-in" : "sellers-out") : o >= 0 ? "sellers-in" : "buyers-out");
/** Every stock with futures, over the past `back` sessions ending at `at`. */
export function placed(file: FuturesFile, back: number, at = file.days.length - 1): Placed[] {
  return Object.keys(file.oi).flatMap((s) => {
    const o1 = file.oi[s][at], o0 = file.oi[s][at - back], p1 = file.px[s][at], p0 = file.px[s][at - back];
    if (!o1 || !o0 || !p1 || !p0) return [];
    const p = (p1 / p0 - 1) * 100, o = (o1 / o0 - 1) * 100;
    return [{ s, p: Math.round(p * 100) / 100, o: Math.round(o * 10) / 10, move: moveOf(p, o) }];
  });
}

/** What the Nifty did over the next `next` weeks after foreign funds' bets stood in a band, beside any week. `nifty` is one close for each of the file's weeks. */
export function betRecord(share: number[], nifty: (number | null)[], [from, to]: [number, number], next = 13): { then: Record_ | null; any: Record_ | null } {
  const all: number[] = [], hit: number[] = [];
  share.forEach((v, i) => {
    const a = nifty[i], b = nifty[i + next];
    if (!a || !b) return;
    const r = (b / a - 1) * 100;
    all.push(r);
    if (v >= from && v < to) hit.push(r);
  });
  return { then: recordOf(hit), any: recordOf(all) };
}
