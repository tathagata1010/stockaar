// Keeps the two daily files (lib/index-days.ts, lib/stock-days.ts) current. The app ships
// with a year already read; a job after each close adds the sessions since. Three small
// requests to NSE a day, however many people visit.
import { cache } from "react";
import etfDaysSeed from "./etf-days-seed.json";
import indexSeed from "./index-days-seed.json";
import stockSeed from "./stock-days-seed.json";
import payoutsSeed from "./payouts-seed.json";
import { ETFS } from "./etfs";
import { addIndexDay, type IndexFile } from "./index-days";
import { NSE_SYMBOLS } from "./nse-symbols";
import { addActions, addSplits, type PayoutFile } from "./payouts";
import { getNseCookie, NSE_UA } from "./shareholding";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { addStockDay, gapsIn, isoDay, unitSplits, splitsByDay, type CorporateAction, type StockDays } from "./stock-days";
import { cookieFor, NSE_SITE } from "./nse-site";

const INDEX_KEY = "index-days:v1";
const STOCK_KEY = "stock-days:v1";
const ETF_KEY = "etf-days:v1";
const PAYOUTS_KEY = "payouts:v1";
const TTL_SEC = 45 * 24 * 60 * 60;
const INDEX_SEED = indexSeed as unknown as IndexFile;
const STOCK_SEED = stockSeed as unknown as StockDays;
const ETF_SEED = etfDaysSeed as unknown as StockDays;
const PAYOUTS_SEED = payoutsSeed as unknown as PayoutFile;

const newest = (f: { days: string[] }) => f.days.at(-1) ?? "";
/** A later deployment can carry newer data than the saved copy, so the newer of the two wins. */
async function newer<T extends { days: string[] }>(key: string, seed: T): Promise<T> {
  const saved = await loadSnapshot<T>(key).catch(() => null);
  return saved && newest(saved) > newest(seed) ? saved : seed;
}
export const getIndexFile = cache(() => newer(INDEX_KEY, INDEX_SEED));
export const getStockDays = cache(() => newer(STOCK_KEY, STOCK_SEED));
export const getEtfDays = cache(() => newer(ETF_KEY, ETF_SEED));
/** Splits, bonuses and dividends since 2015 (lib/payouts.ts). */
export const getPayouts = cache(async (): Promise<PayoutFile> => {
  const saved = await loadSnapshot<PayoutFile>(PAYOUTS_KEY).catch(() => null);
  return saved && saved.to > PAYOUTS_SEED.to ? saved : PAYOUTS_SEED;
});

/** Works a figure out once per file rather than once per visitor. */
export function oncePer<F extends object, T>(work: (file: F) => T): (file: F) => T {
  const done = new WeakMap<F, T>();
  return (file) => {
    if (!done.has(file)) done.set(file, work(file));
    return done.get(file)!;
  };
}

const ddmmyyyy = (day: string, sep = "") => day.split("-").reverse().join(sep);
const DAY_MS = 86_400_000;
/** Days after `from`, up to today in India, oldest first. Weekends too: the exchange has opened on a budget Sunday. */
export function daysAfter(from: string, now = Date.now(), most = 20): string[] {
  const today = new Date(now + 19_800_000).toISOString().slice(0, 10);
  const out: string[] = [];
  for (let t = Date.parse(from) + DAY_MS; out.length < most; t += DAY_MS) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (day > today) break;
    out.push(day);
  }
  return out;
}

type Answer = { text: string } | "none" | "failed";
async function ask(url: string, cookie: string): Promise<Answer> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": NSE_UA, Accept: "*/*", Referer: `${NSE_SITE}/all-reports`, ...cookieFor(url, cookie) }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (r.status === 404) return "none";
    const text = r.ok ? await r.text() : "";
    return text && !/^\s*</.test(text) ? { text } : "failed";
  } catch {
    return "failed";
  }
}

/**
 * The day's splits and bonuses without NSE's list, which it does not give to every address:
 * Yahoo is asked about the few stocks that opened far from their last close. Null when that
 * cannot be settled, and the day then waits for the next run rather than show a false crash.
 */
async function splitsFromYahoo(day: string, gaps: Map<string, number>): Promise<Map<string, number> | null> {
  const out = new Map<string, number>();
  const recent = Date.now() - Date.parse(day) < 3 * DAY_MS;
  for (const [symbol, gap] of gaps) {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS?interval=1d&range=1mo&events=split`, { headers: { "User-Agent": NSE_UA }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
      if (!r.ok) return null;
      const splits = Object.values(((await r.json())?.chart?.result?.[0]?.events?.splits ?? {}) as Record<string, { date: number; numerator: number; denominator: number }>);
      const on = splits.find((x) => new Date(x.date * 1000 + 19_800_000).toISOString().slice(0, 10) === day);
      if (on) out.set(symbol, on.denominator / on.numerator);
      // Halved with no reason given: Yahoo may not have it yet. After three days it is a real fall, or a business split off.
      else if (gap < 0.6 && recent) return null;
    } catch {
      return null;
    }
  }
  return out;
}

/** Adds the sessions NSE has published since the last one held. A holiday has no file; a day that did not load stops the run, so no session is ever skipped. */
export async function warmMarketDays(): Promise<{ indices: string; stocks: string; added: string[] }> {
  const [i0, s0, e0] = await Promise.all([getIndexFile(), getStockDays(), getEtfDays()]);
  const cookie = (await getNseCookie().catch(() => null)) ?? "";
  const added: string[] = [];

  const index = structuredClone(i0);
  for (const day of daysAfter(newest(index))) {
    const got = await ask(`https://nsearchives.nseindia.com/content/indices/ind_close_all_${ddmmyyyy(day)}.csv`, cookie);
    if (got === "failed") break;
    if (got !== "none" && addIndexDay(index, day, got.text)) added.push(`indices ${day}`);
  }
  if (newest(index) > newest(i0)) await saveSnapshot(INDEX_KEY, index, TTL_SEC);

  const stocks = structuredClone(s0), etfs = structuredClone(e0);
  const due = daysAfter(newest(stocks));
  if (due.length) {
    const list = await ask(`${NSE_SITE}/api/corporates-corporateActions?index=equities&from_date=${ddmmyyyy(due[0], "-")}&to_date=${ddmmyyyy(due.at(-1)!, "-")}`, cookie);
    // Without the list a split would look like a crash, so Yahoo is asked instead.
    let splits: ReturnType<typeof splitsByDay> | null = null, actions: CorporateAction[] | null = null;
    try { actions = list !== "failed" && list !== "none" ? (JSON.parse(list.text) as CorporateAction[]) : null; splits = actions && splitsByDay(actions); } catch { /* Not JSON: a refusal. */ }
    let payouts = await getPayouts();
    const symbols = NSE_SYMBOLS.filter((s) => s.exchange === "NSE").map((s) => s.symbol), funds = ETFS.map((e) => e.s);
    for (const day of due) {
      const got = await ask(`https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${ddmmyyyy(day)}.csv`, cookie);
      if (got === "failed") break;
      if (got === "none") continue;
      const on = splits ? splits.get(day) : await splitsFromYahoo(day, gapsIn(stocks, got.text, symbols));
      if (on === null) break;
      if (addStockDay(stocks, day, got.text, symbols, on)) added.push(`stocks ${day}`);
      if (day > payouts.to) payouts = actions ? addActions(payouts, actions.filter((a) => isoDay(a.exDate) === day), (s) => (symbols.includes(s) ? s : null), day) : { ...addSplits(payouts, day, on), to: day };
      addStockDay(etfs, day, got.text, funds, unitSplits(gapsIn(etfs, got.text, funds)));
    }
    if (newest(stocks) > newest(s0)) await saveSnapshot(STOCK_KEY, stocks, TTL_SEC);
    if (payouts.to > (await getPayouts()).to) await saveSnapshot(PAYOUTS_KEY, payouts, TTL_SEC);
    if (newest(etfs) > newest(e0)) await saveSnapshot(ETF_KEY, etfs, TTL_SEC);
  }
  return { indices: newest(index), stocks: newest(stocks), added };
}
