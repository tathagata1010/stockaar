// Brings the fund files up to date. Run by a job, never by a visitor's request.
import fs from "node:fs/promises";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { unzipText } from "@/lib/unzip";
import { between, costsFor, latestPrices, pricesOn, reportDay, reportOn, type Cost, type PriceRow } from "./amfi";
import { addPrices, joinFunds, settle, thin } from "./build";
import type { FundFile, PriceFile } from "./types";

const DAY = 86_400_000, iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const packFile = (value: unknown) => JSON.stringify({ gz: gzipSync(JSON.stringify(value), { level: 9 }).toString("base64") });
export const readSeed = <T>(seed: { gz: string }) => JSON.parse(gunzipSync(Buffer.from(seed.gz, "base64")).toString("utf8")) as T;

/** The last weekday of each month from `since` up to a year ago, then every Friday. */
export function daysWanted(since: string, last: string): string[] {
  const out: string[] = [], yearAgo = iso(Date.parse(last) - 370 * DAY);
  for (let y = Number(since.slice(0, 4)), m = Number(since.slice(5, 7)); ; m === 12 ? (y++, (m = 1)) : m++) {
    let t = Date.UTC(y, m, 0);
    while ([0, 6].includes(new Date(t).getUTCDay())) t -= DAY;
    if (iso(t) >= last) break;
    out.push(iso(t));
  }
  for (let t = Date.parse(yearAgo); iso(t) < last; t += DAY) if (new Date(t).getUTCDay() === 5) out.push(iso(t));
  return [...new Set([...out, last])].sort();
}
/** Costs move slowly, and their sheet is the largest file AMFI serves. */
const COSTS_EVERY = 6 * DAY;

export async function refreshFunds({ funds: was, prices: held, since = "2013-01", say = () => {}, cache, most = Infinity }: { funds: FundFile | null; prices: PriceFile | null; since?: string; say?: (line: string) => void; /** A folder to keep past days in while building. */ cache?: string; /** At most this many past days in one run. */ most?: number }) {
  const today = iso(Date.now() + 5.5 * 3_600_000), day = await reportDay(today);
  if (!day) throw new Error("AMFI has no report for the past week");
  const past = async (d: string): Promise<PriceRow[]> => {
    const file = cache && path.join(cache, `${d}.json`);
    if (file) try { return JSON.parse(await fs.readFile(file, "utf8")) as PriceRow[]; } catch { /* Not read yet. */ }
    const rows = await pricesOn(d);
    if (file && rows.length) { await fs.mkdir(cache!, { recursive: true }); await fs.writeFile(file, JSON.stringify(rows)); }
    await between(500);
    return rows;
  };
  const report = await reportOn(day);
  say(`report for ${day}: ${report.length} schemes`);
  if (report.length < 1_500) throw new Error(`AMFI's report for ${day} has only ${report.length} schemes`);
  const onDay = await past(day), codes = await latestPrices();
  let costs: Cost[] = [];
  if (!was?.costsOn || Date.parse(today) - Date.parse(was.costsOn) > COSTS_EVERY) {
    // The first days of a month have few rows yet, so the month before fills in.
    const months = Number(today.slice(8)) > 5 ? [today] : [iso(Date.parse(`${today.slice(0, 7)}-01`) - DAY), today];
    for (const month of months) {
      const got = await costsFor(month, unzipText).catch((e) => { say(`costs for ${month.slice(0, 7)}: ${(e as Error).message}`); return [] as Cost[]; });
      costs = [...costs.filter((c) => !got.some((g) => g.name === c.name)), ...got];
    }
    say(`costs: ${costs.length} schemes`);
  }
  const { file: funds, left } = joinFunds({ report, onDay, codes, costs, was, day, builtAt: Date.now() });
  say(`joined ${funds.funds.length}, left out ${left.length}`);
  let prices = held ?? { days: [], rows: {} }, added = 0;
  const have = new Set(prices.days), wanted = daysWanted(since, day).filter((d) => !have.has(d) && (!held || d > held.days.at(-1)!)).reverse().slice(0, most);
  for (const want of wanted) {
    // A holiday has no prices, or only those of cash funds. The day before stands in.
    for (let d = want, i = 0; i < 6; i++, d = iso(Date.parse(d) - DAY)) {
      if ([0, 6].includes(new Date(d).getUTCDay())) continue;
      const rows = d === day ? onDay : await past(d);
      if (rows.length < 3_000 || rows.filter((r) => /flexi|large|equity|index|nifty|growth fund/i.test(r.name)).length < 500) continue;
      if (!have.has(d)) { prices = addPrices(prices, d, new Map(rows.map((r) => [r.code, r.price])), funds.funds); have.add(d); added++; }
      break;
    }
    if (added % 12 === 0) say(`prices back to ${want}`);
  }
  prices = settle(thin(prices), funds.funds);
  for (const f of funds.funds) { const row = prices.rows[f.id]; if (row) f.from = prices.days[row[0]]; else delete f.from; }
  return { funds, prices, left, added };
}
