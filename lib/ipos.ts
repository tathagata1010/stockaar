// New listings: what a company asked for its shares, who wanted them, and what they are worth
// now. Everything comes from NSE: its list of issues, each issue's own page, and the daily
// price file. No grey market prices: nobody publishes those officially, so nobody can check them.
import { isoDay } from "./stock-days";

/** The main board, or the board for small companies, where one application costs two lakh or more. */
export type Board = "main" | "sme";
/** How many times over the shares set aside for each group were asked for. */
export type Asked = { all: number; /** Banks, funds and insurers. */ big?: number; /** Bids above ₹2 lakh. */ rich?: number; /** Bids up to ₹2 lakh, or two lots on the small board. */ small?: number };
export type Issue = {
  s: string; n: string; b: Board;
  open: string; close: string;
  /** The price range, and the price paid once it is settled. */
  lo: number; hi: number; at?: number;
  /** Fewest shares one person can ask for. */
  lot?: number;
  /** ₹ crore that goes to the company, and to those who sell their own shares. */
  fresh?: number; sale?: number;
  asked?: Asked;
  /** Applications, which NSE counts on the small board only. */
  people?: number;
  /** The first day it traded, with that day's first and last price. */
  on?: string; first?: [open: number, close: number];
  /** Last close, counted in the shares people applied for: a later split is undone. */
  now?: number; seen?: string;
  /** How many shares one became through splits and bonuses, when not 1. */
  k?: number;
};
/** Withdrawn or put off, or the extra days NSE lists as an issue of their own when people may take their bids back. NSE says so in the name. */
export const calledOff = (i: Pick<Issue, "n">) => /-\s*issue\s+(?:withdrawn|postponed)|withdrawal option/i.test(i.n);
export type IssueFile = { builtAt: number; /** Last session folded in. */ day: string; list: Issue[] };

/* ---------- Reading NSE ---------- */

/** One line of NSE's lists. The finished issues and the current ones name the same things differently. */
export type NseIssue = {
  company?: string; companyName?: string; symbol?: string; securityType?: string; series?: string; issueType?: string | null;
  ipoStartDate?: string; ipoEndDate?: string; issueStartDate?: string; issueEndDate?: string; listingDate?: string | null;
  priceRange?: string | null; issuePrice?: string | null;
};
/** Every number in a text, whatever stands before it. "Rs.100 to Rs.106" is 100 and 106, never 0.1. */
const numbers = (text: string) => [...text.replace(/(\d),(?=\d)/g, "$1").matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])).filter((n) => n > 0);
const trim = (name: string) => name.replace(/\s+/g, " ").replace(/\s*\b(limited|ltd)\.?\s*$/i, "").trim();

/** Null for bonds, trusts and anything without dates or a price: only a company selling its shares counts. */
export function readIssue(r: NseIssue): Issue | null {
  const type = (r.securityType ?? r.series ?? "").toUpperCase(), b: Board | null = /^(EQUITY|EQ|BE)$/.test(type) ? "main" : /^(SME|SM|ST)$/.test(type) ? "sme" : null;
  const s = r.symbol?.trim(), name = (r.company ?? r.companyName)?.trim(), open = isoDay(r.ipoStartDate ?? r.issueStartDate ?? ""), close = isoDay(r.ipoEndDate ?? r.issueEndDate ?? "");
  // Bonds of small companies are filed under SME too. Their symbols start with the interest rate.
  if (!b || !s || !name || !open || !close || close < open || (b === "sme" && /^\d/.test(s)) || /withdrawn/i.test(r.issueType ?? "")) return null;
  const current = r.priceRange === undefined, band = numbers((current ? r.issuePrice : r.priceRange) ?? ""), paid = current ? undefined : numbers(r.issuePrice ?? "")[0];
  if (!band.length && !paid) return null;
  const lo = band.length ? Math.min(...band) : paid!, hi = band.length ? Math.max(...band) : paid!;
  return { s, n: trim(name), b, open, close, lo, hi, ...(paid ? { at: paid } : {}) };
}

/** NSE's page for one issue. */
export type NseDetail = {
  issueInfo?: { dataList?: { title: string | null; value: string | null }[] };
  bidDetails?: { category: string; noofapplication?: string }[];
  activeCat?: { dataList?: { category: string; noOfTotalMeant?: string; noOfSharesBid?: string; noOfShareOffered?: string }[] };
};
const CRORE = 1e7, UNIT: Record<string, number> = { million: 1e6, mn: 1e6, billion: 1e9, crore: CRORE, cr: CRORE, lakh: 1e5, lac: 1e5 };
/** The first amount after `from` in the text, in ₹ crore. Shares are counted at the top of the price range. */
function amountIn(text: string, price: number): number | undefined {
  const money = /(?:rs\.?|₹|inr|rupees)\s*\.?\s*(\d[\d.]*)\s*(million|mn|billion|crore|cr|lakh|lac)/i.exec(text), shares = /(\d+)\s*(?:number of\s*)?(?:fully paid[- ]up\s*)?(?:new\s*)?(?:equity\s*)?shares/i.exec(text);
  const m = money && (!shares || money.index <= shares.index) ? money : null;
  const v = m ? (Number(m[1]) * UNIT[m[2].toLowerCase()]) / CRORE : shares ? (Number(shares[1]) * price) / CRORE : undefined;
  return v && v > 0.5 && v < 100_000 ? Math.round(v * 10) / 10 : undefined;
}
/** Splits "Fresh issue of … and offer for sale of …" into what the company gets and what old owners get. */
export function moneyIn(size: string, price: number): { fresh?: number; sale?: number } {
  // What is set aside for staff or lead investors is part of the same shares.
  const text = size.replace(/(\d),(?=\d)/g, "$1").replace(/\((?:[^()]|\([^()]*\))*\)/g, " ").replace(/\b(?:including|out of which)\b[^]*$/i, " ").replace(/\s+/g, " ");
  const f = text.search(/fresh\s*(?:issue|equity)/i), o = text.search(/offer\s*(?:for|of)\s*sale|\bofs\b/i);
  const part = (from: number, other: number) => (from < 0 ? undefined : amountIn(text.slice(from, other > from ? other : undefined), price));
  const fresh = part(f, o), sale = part(o, f);
  // A part that is named but cannot be read leaves both out: half an answer would mislead.
  if ((f >= 0 && !fresh) || (o >= 0 && !sale)) return {};
  return { ...(fresh ? { fresh } : {}), ...(sale ? { sale } : {}) };
}
export function readDetail(d: NseDetail, price: number, board: Board): Pick<Issue, "lot" | "fresh" | "sale" | "asked" | "people"> {
  const info = d.issueInfo?.dataList ?? [], says = (title: RegExp) => info.find((r) => r.title && title.test(r.title) && r.value)?.value ?? "";
  const least = numbers(says(/^(minimum order quantity)$/i))[0], lots = numbers(says(/^(bid lot|lot size|market lot)$/i))[0];
  // Since July 2025 one person has to ask for two lots on the small board.
  const lot = board === "sme" ? (lots ? lots * 2 : least) : least ?? lots;
  const rows = d.activeCat?.dataList ?? [], times = (name: RegExp) => { const v = Number(rows.find((r) => name.test(r.category))?.noOfTotalMeant); return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : undefined; };
  const all = times(/^total$/i), big = times(/^qualified institutional/i), rich = times(/^non[- ]?institutional investors$/i), small = times(/^(retail individual|individual investors)/i);
  const people = Number(d.bidDetails?.find((r) => /^total$/i.test(r.category))?.noofapplication);
  return { ...(lot ? { lot } : {}), ...(people > 0 ? { people } : {}), ...moneyIn(says(/^issue size$/i), price), ...(all ? { asked: { all, ...(big !== undefined ? { big } : {}), ...(rich !== undefined ? { rich } : {}), ...(small !== undefined ? { small } : {}) } } : {}) };
}

/* ---------- The daily price file ---------- */

export type DayPrice = { was: number; open: number; close: number };
/** Every share in NSE's daily file, small companies' too. */
const TRADED = new Set(["EQ", "BE", "BZ", "SM", "ST", "SZ"]);
export function readPrices(text: string): Map<string, DayPrice> {
  const out = new Map<string, DayPrice>(), lines = text.split(/\r?\n/), head = (lines[0] ?? "").split(",").map((h) => h.trim());
  const [s, series, was, open, close] = ["SYMBOL", "SERIES", "PREV_CLOSE", "OPEN_PRICE", "CLOSE_PRICE"].map((n) => head.indexOf(n));
  if (s < 0 || close < 0) return out;
  for (const line of lines.slice(1)) {
    const c = line.split(",").map((x) => x.trim());
    if (TRADED.has(c[series]) && Number(c[close]) > 0) out.set(c[s], { was: Number(c[was]), open: Number(c[open]), close: Number(c[close]) });
  }
  return out;
}

/**
 * Splits worked out from the prices, for those NSE's own list leaves out (C K K Retail Mart, 8 December 2026).
 * Hardly any share may move more than 20% in a day, so a first price far below that, and on one of the usual terms, is a split.
 */
export function splitsIn(file: IssueFile, prices: Map<string, DayPrice>): Map<string, number> {
  const out = new Map<string, number>();
  for (const i of file.list) {
    const p = i.on ? prices.get(i.s) : undefined, gap = p && p.was > 0 && p.open > 0 ? p.open / p.was : 1;
    const near = [2 / 3, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 10].reduce((a, b) => (Math.abs(Math.log(b / gap)) < Math.abs(Math.log(a / gap)) ? b : a));
    if (gap < 0.75 && Math.abs(Math.log(near / gap)) < 0.09) out.set(i.s, near);
  }
  return out;
}

/** A first trade later than this after the last bid was not a first trade: we only began to look then. */
const SOON_MS = 15 * 86_400_000;
export const inTime = (i: Issue, day: string) => Date.parse(day) - Date.parse(i.close) <= SOON_MS;

/** Folds one session in: a company's first day, and everyone's last price. `listed` is what a price is multiplied by that day, from NSE's list of splits. */
export function addDay(file: IssueFile, day: string, prices: Map<string, DayPrice>, listed?: Map<string, number>): void {
  if (day <= file.day || prices.size < 500) return;
  const splits = new Map([...splitsIn(file, prices), ...(listed ?? [])]);
  file.list = file.list.filter((i) => {
    const p = prices.get(i.s);
    if (!p) return true;
    // It traded before its issue closed, so these are more shares of a company already listed.
    if (!i.on && day <= i.close) return false;
    if (!i.on && !inTime(i, day)) return true;
    if (!i.on) { i.on = day; i.first = [p.open, p.close]; i.at ??= p.was; }
    else { const f = splits.get(i.s); if (f) i.k = Math.round(((i.k ?? 1) / f) * 1e4) / 1e4; }
    i.now = Math.round(p.close * (i.k ?? 1) * 100) / 100; i.seen = day;
    return true;
  });
  file.day = day;
}

/** Puts NSE's newest list into the file. What is already known about an issue stays. */
export function addIssues(file: IssueFile, rows: Issue[]): void {
  const held = new Map(file.list.map((i) => [`${i.s} ${i.open}`, i]));
  for (const r of rows) {
    const was = held.get(`${r.s} ${r.open}`);
    if (was) Object.assign(was, { n: r.n, close: r.close, lo: r.lo, hi: r.hi, ...(r.at ? { at: r.at } : {}) }); else held.set(`${r.s} ${r.open}`, r);
  }
  file.list = [...held.values()].sort((a, b) => (a.open === b.open ? a.s.localeCompare(b.s) : a.open < b.open ? 1 : -1));
}
