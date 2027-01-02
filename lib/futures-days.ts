// Keeps the futures file and the exchange's watch list current: three or four small requests
// to NSE after each close, however many people visit.
import { cache } from "react";
import futuresSeed from "./futures-seed.json";
import watchSeed from "./exchange-watch-seed.json";
import { follow, readWatch, type WatchFile } from "./exchange-watch";
import { addContracts, addFunds, addPeople, readContracts, readFunds, readPeople, type FuturesFile } from "./futures";
import { NSE_SYMBOLS } from "./nse-symbols";
import { NSE_UA } from "./shareholding";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { unzip } from "./unzip";
import { NSE_SITE } from "./nse-site";

const FUTURES_KEY = "futures-days:v1", WATCH_KEY = "exchange-watch-days:v1", TTL_SEC = 45 * 24 * 60 * 60;
const SEED = futuresSeed as unknown as FuturesFile, WATCH_SEED = watchSeed as unknown as WatchFile;
const flip = (day: string, sep = "") => day.split("-").reverse().join(sep);
export const contractsUrl = (day: string) => `https://nsearchives.nseindia.com/content/fo/BhavCopy_NSE_FO_0_0_0_${day.replaceAll("-", "")}_F_0000.csv.zip`;
export const peopleUrl = (day: string) => `https://nsearchives.nseindia.com/content/nsccl/fao_participant_oi_${flip(day)}.csv`;
export const watchUrl = (day: string) => `https://nsearchives.nseindia.com/content/cm/REG1_IND${flip(day).slice(0, 4)}${day.slice(2, 4)}.csv`;
const FUNDS_URL = `${NSE_SITE}/api/fiidiiTradeReact`;

/** A later deployment can carry newer data than the saved copy, so the newer of the two wins. */
export const getFutures = cache(async (): Promise<FuturesFile> => {
  const saved = await loadSnapshot<FuturesFile>(FUTURES_KEY).catch(() => null);
  return saved && (saved.days.at(-1) ?? "") > SEED.days.at(-1)! ? saved : SEED;
});
export const getWatch = cache(async (): Promise<WatchFile> => {
  const saved = await loadSnapshot<WatchFile>(WATCH_KEY).catch(() => null);
  return saved && saved.day > WATCH_SEED.day ? saved : WATCH_SEED;
});

async function ask(url: string): Promise<Buffer | "none" | "failed"> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": NSE_UA, Accept: "*/*", Referer: `${NSE_SITE}/all-reports` }, signal: AbortSignal.timeout(25_000), cache: "no-store" });
    return r.status === 404 ? "none" : r.ok ? Buffer.from(await r.arrayBuffer()) : "failed";
  } catch { return "failed"; }
}
/** Reads the sessions in `days` that are not held yet. A day that did not load stops its own series there, so none is skipped. */
export async function warmFutures(days: string[]): Promise<{ futures: string; watch: string; added: number }> {
  const file = structuredClone(await getFutures());
  let watch = await getWatch(), added = 0;
  const since = (last: string) => days.filter((d) => d > last);
  for (const d of since(file.days.at(-1) ?? "")) {
    const got = await ask(contractsUrl(d));
    if (got === "failed") break;
    if (got === "none") continue;
    let c = null;
    try { c = readContracts(unzip(got)); } catch { break; }
    if (c?.day === d && addContracts(file, c)) added++;
  }
  for (const d of since(file.people.weeks.at(-1) ?? "")) {
    const got = await ask(peopleUrl(d));
    if (got === "failed") break;
    const p = got === "none" ? null : readPeople(got.toString("utf8"), d);
    if (p && addPeople(file, d, p)) added++;
  }
  const cash = await ask(FUNDS_URL);
  if (typeof cash !== "string") { try { const f = readFunds(JSON.parse(cash.toString("utf8"))); if (f && addFunds(file, f)) added++; } catch { /* A page instead of figures. */ } }
  const known = new Set(NSE_SYMBOLS.map((s) => s.symbol)), had = watch.day;
  for (const d of since(watch.day)) {
    const got = await ask(watchUrl(d));
    if (got === "failed") break;
    const w = got === "none" ? null : readWatch(got.toString("utf8"), d, known);
    if (w) watch = follow(watch, w);
  }
  if (added) await saveSnapshot(FUTURES_KEY, file, TTL_SEC);
  if (watch.day > had) await saveSnapshot(WATCH_KEY, watch, TTL_SEC);
  return { futures: file.days.at(-1) ?? "", watch: watch.day, added };
}
