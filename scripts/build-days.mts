// Collects what NSE publishes after every close: each stock's prices, volume and delivery,
// and each index with its P/E. Two files a day hold the whole market, so a year is
// about five hundred small downloads, kept beside the progress of the other bulk scripts.
// Run: npm run days                download what is missing, then write the app's files
//      npm run days -- --assemble  only put together what is already here
//      npm run days -- --lists     read again which stocks are in each index, splits and the ETF list
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { nseFetcher, nseQueue, NotRead } from "./nse-queue.mts";
import { addIndexDay, emptyIndexFile, indexGroup, indexName, indexSlug } from "../lib/index-days";
import { readEtfList } from "../lib/etfs";
import { addStockDay, emptyStockDays, splitsByDay, type CorporateAction, gapsIn, unitSplits } from "../lib/stock-days";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { NSE_SITE } from "../lib/nse-site";

const KEPT = path.join(os.tmpdir(), "stockaar-days");
fs.mkdirSync(KEPT, { recursive: true });
const INDEX_LISTS = JSON.parse(fs.readFileSync(new URL("./index-lists.json", import.meta.url), "utf8")) as Record<string, string>;
const SESSIONS = 252;
/** Mood and valuation need a longer view than prices do, but one reading a week is enough. */
const FIRST_WEEK = "2016-01-01";

const fileOf = (kind: "stocks" | "indices", day: string) => path.join(KEPT, `${kind}-${day}.csv.gz`);
const ddmmyyyy = (day: string) => day.split("-").reverse().join("");
const urlOf = (kind: "stocks" | "indices", day: string) => kind === "stocks"
  ? `https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${ddmmyyyy(day)}.csv`
  : `https://nsearchives.nseindia.com/content/indices/ind_close_all_${ddmmyyyy(day)}.csv`;

/**
 * The days NSE was open, so that few holidays are asked for. The Nifty's history has the
 * odd hole, so two large stocks are read as well: a day that any of them traded counts.
 */
async function sessions(): Promise<string[]> {
  const days = await Promise.all(["%5ENSEI", "TCS.NS", "RELIANCE.NS"].map(tradedOn));
  return [...new Set(days.flat())].sort();
}
async function tradedOn(symbol: string): Promise<string[]> {
  const to = Math.floor(Date.now() / 1000);
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?period1=${to - 12 * 366 * 86_400}&period2=${to}&interval=1d`, { headers: { "User-Agent": "Mozilla/5.0" } });
  const r = (await res.json()).chart.result[0] as { timestamp: number[]; indicators: { quote: { close: (number | null)[] }[] } };
  const ist = (t: number) => new Date((t + 19_800) * 1000).toISOString().slice(0, 10);
  const now = new Date(Date.now() + 19_800_000);
  const closed = now.getUTCHours() >= 19 ? now.toISOString().slice(0, 10) : new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
  return [...new Set(r.timestamp.filter((_, i) => r.indicators.quote[0].close[i] !== null).map(ist))].filter((d) => d <= closed);
}

/** The last session of each calendar week, so that the same days are picked whenever this runs. */
const lastOfWeek = (days: string[]) => days.filter((d, i) => i === days.length - 1 || weekOf(days[i + 1]) !== weekOf(d));
const weekOf = (d: string) => Math.floor((Date.parse(d) / 86_400_000 + 3) / 7);

if (!process.argv.includes("--assemble")) {
  const all = await sessions();
  const recent = all.slice(-SESSIONS);
  const weekly = lastOfWeek(all).filter((d) => d >= FIRST_WEEK);
  // Indices first: more of the site rests on them.
  const jobs = [
    ...[...new Set([...weekly, ...recent])].sort().reverse().map((d) => ["indices", d] as const),
    ...recent.toReversed().map((d) => ["stocks", d] as const),
  ].filter(([k, d]) => !fs.existsSync(fileOf(k, d)));
  console.log(`${recent.length} sessions from ${recent[0]}, ${weekly.length} weekly readings from ${weekly[0]}; ${jobs.length} files to download`);
  const queue = nseQueue({ gapMs: 1000 });
  await queue.rested();
  const get = await nseFetcher(queue, `${NSE_SITE}/all-reports`);
  let ok = 0, none = 0, later = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job && !queue.stopped; job = jobs.shift()) {
      const [kind, day] = job;
      try {
        const text = await get(urlOf(kind, day));
        if (text && /^(?:SYMBOL|Index Name)/.test(text.trimStart())) { fs.writeFileSync(fileOf(kind, day), gzipSync(text)); ok++; } else none++;
      } catch (e) { if (!(e instanceof NotRead)) throw e; later++; }
      if ((ok + none + later) % 100 === 0) console.log(`${ok} saved, ${none} not published, ${later} to try again; ${jobs.length} left, now at ${day}`);
    }
  }));
  console.log(`${later || jobs.length ? "stopped early" : "downloaded"}: ${ok} saved, ${none} not published, ${later + jobs.length} left`);
  if (later || jobs.length) process.exit(3);
}
const readDay = (kind: "stocks" | "indices", day: string) => gunzipSync(fs.readFileSync(fileOf(kind, day))).toString("utf8");

/* ---------- Lists that change now and then ---------- */

const LISTS = path.join(KEPT, "lists.json");
type Lists = { actions: CorporateAction[]; etfs: string; members: Record<string, string[]> };
const held = (kind: "stocks" | "indices") => fs.readdirSync(KEPT).filter((f) => f.startsWith(`${kind}-`)).map((f) => f.slice(kind.length + 1, -7)).sort();

if (!fs.existsSync(LISTS) || process.argv.includes("--lists")) {
  const queue = nseQueue({ gapMs: 1000 });
  const get = await nseFetcher(queue, `${NSE_SITE}/market-data/live-equity-market`);
  const dmy = (t: number) => new Date(t).toISOString().slice(0, 10).split("-").reverse().join("-");
  const actions: CorporateAction[] = [];
  const start = Date.parse(held("stocks")[0] ?? new Date(Date.now() - 370 * 86_400_000).toISOString().slice(0, 10));
  for (let from = start; from <= Date.now(); from += 60 * 86_400_000) {
    const text = await get(`${NSE_SITE}/api/corporates-corporateActions?index=equities&from_date=${dmy(from)}&to_date=${dmy(Math.min(Date.now(), from + 59 * 86_400_000))}`);
    actions.push(...(JSON.parse(text ?? "[]") as CorporateAction[]).map(({ symbol, exDate, subject }) => ({ symbol, exDate, subject })));
  }
  const etfs = await get("https://nsearchives.nseindia.com/content/equities/eq_etfseclist.csv") ?? "";
  // One small file per index. scripts/index-lists.json holds their names, which follow no rule.
  const wanted = Object.entries(INDEX_LISTS);
  const members: Record<string, string[]> = {};
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let i = wanted.shift(); i; i = wanted.shift()) {
      const text = await get(`https://nsearchives.nseindia.com/content/indices/${i[1]}.csv`).catch(() => null);
      const symbols = text?.startsWith("Company Name") ? text.split(/\r?\n/).slice(1).map((l) => l.split(",").at(-3)?.trim() ?? "").filter(Boolean) : [];
      if (symbols.length) members[i[0]] = symbols.sort();
    }
  }));
  fs.writeFileSync(LISTS, JSON.stringify({ actions, etfs, members } satisfies Lists));
  console.log(`${actions.length} corporate actions, ${etfs.split("\n").length} ETFs, members of ${Object.keys(members).length} indices`);
}

/* ---------- The app's files ---------- */

const lists = JSON.parse(fs.readFileSync(LISTS, "utf8")) as Lists;
const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "lib");
const write = (name: string, value: unknown) => {
  const file = path.join(LIB, name), text = JSON.stringify(value);
  fs.writeFileSync(`${file}.new`, text);
  fs.renameSync(`${file}.new`, file);
  console.log(`${name}: ${(text.length / 1024).toFixed(0)} KB, ${(gzipSync(text).length / 1024).toFixed(0)} KB packed`);
};

const indexDays = held("indices");
// Daily closes begin where the days run without a gap; before that there is one a week.
const stockDaysHeld = held("stocks");
const dailyFrom = indexDays.slice(-SESSIONS - 1).find((d, i, a) => a.slice(i + 1).every((x, k) => Date.parse(x) - Date.parse(a[i + k]) < 5.5 * 86_400_000)) ?? indexDays.at(-1)!;
const weeklyBefore = new Set(lastOfWeek(indexDays.filter((d) => d < dailyFrom)));
const index = emptyIndexFile();
for (const d of indexDays) if (d >= dailyFrom || weeklyBefore.has(d)) addIndexDay(index, d, readDay("indices", d), { daily: d >= dailyFrom });
write("index-days-seed.json", index);

const splits = splitsByDay(lists.actions);
const etfs = readEtfList(lists.etfs);
const symbols = NSE_SYMBOLS.filter((s) => s.exchange === "NSE").map((s) => s.symbol);
const stocks = emptyStockDays(), funds = emptyStockDays(), units = etfs.map((e) => e.s);
for (const d of stockDaysHeld) {
  const text = readDay("stocks", d);
  addStockDay(stocks, d, text, symbols, splits.get(d));
  addStockDay(funds, d, text, units, unitSplits(gapsIn(funds, text, units)));
}
write("stock-days-seed.json", stocks);
write("etf-days-seed.json", funds);
write("etfs-seed.json", etfs);
write("index-members-seed.json", lists.members);
console.log(`indices ${index.days[0]} to ${index.days.at(-1)} (${index.days.length} sessions, ${index.weeks.length} weeks, ${Object.keys(index.rows).length} indices); stocks ${stocks.days[0]} to ${stocks.days.at(-1)} (${stocks.days.length} sessions, ${Object.keys(stocks.rows).length} stocks); ${Object.keys(funds.rows).length} ETFs`);
process.exit(0);
