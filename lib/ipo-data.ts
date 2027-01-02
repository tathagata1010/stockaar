// Keeps the file of new listings (lib/ipos.ts) up to date: NSE's list of issues, the page of
// each one that is still changing, and the sessions since the last run. The site's own job
// (app/api/cron/ipos) and GitHub's (scripts/publish-snapshots.mts) both run this, and the
// newer copy is the one shown.
import { cache } from "react";
import SEED from "./ipos-seed.json";
import { addDay, addIssues, inTime, readDetail, readIssue, readPrices, type Issue, type IssueFile, type NseDetail, type NseIssue } from "./ipos";
import { daysAfter } from "./market-days";
import { getNseCookie, NSE_UA } from "./shareholding";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { isFor, splitsByDay, type CorporateAction } from "./stock-days";
import { cookieFor, NSE_SITE } from "./nse-site";

export const IPOS_KEY = "ipos:v1";
const TTL_SEC = 60 * 86_400;
/** Thirteen months: enough for the last hundred on each board. */
const KEEP_MS = 400 * 86_400_000;
const NSE = `${NSE_SITE}/api`;
export const LISTS = [`${NSE}/public-past-issues`, `${NSE}/ipo-current-issue`, `${NSE}/all-upcoming-issues?category=ipo`];
export const detailUrl = (i: Issue) => `${NSE}/ipo-detail?symbol=${encodeURIComponent(i.s)}&series=${i.b === "sme" ? "SME" : "EQ"}`;
const dmy = (day: string, sep = "") => day.split("-").reverse().join(sep);
/** One list for each board. */
export const actionsUrls = (from: string, to: string) => ["equities", "sme"].map((index) => `${NSE}/corporates-corporateActions?index=${index}&from_date=${dmy(from, "-")}&to_date=${dmy(to, "-")}`);
export const pricesUrl = (day: string) => `https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${dmy(day)}.csv`;

export const getIssues = cache(async (): Promise<IssueFile> => {
  const held = await loadSnapshot<IssueFile>(IPOS_KEY, 10 * 60).catch(() => null), seed = SEED as unknown as IssueFile;
  return held && held.builtAt > seed.builtAt ? held : seed;
});

/** Text, null when NSE has no such file, or a throw when it was not read. */
export type Get = (url: string) => Promise<string | null>;
const rows = (text: string | null): NseIssue[] => { const j = JSON.parse(text ?? "[]") as NseIssue[] | { data?: NseIssue[] }; return Array.isArray(j) ? j : j.data ?? []; };

/** Issues whose page is still changing, or was never read. */
const unread = (i: Issue, today: string) => !(i.asked || i.people) || i.close >= today || (!i.on && Date.parse(today) - Date.parse(i.close) < 5 * 86_400_000);

/** Brings a file up to date. Whatever could not be read is left for the next run; what is held is never emptied. */
export async function refreshIssues(was: IssueFile, get: Get, now = Date.now(), most = 14): Promise<{ file: IssueFile; read: number; added: string[] }> {
  const file = structuredClone(was), today = new Date(now + 19_800_000).toISOString().slice(0, 10), added: string[] = [];
  let read = 0;
  for (const url of LISTS) {
    try { const held = new Set(file.list.map((i) => `${i.s} ${i.open}`)); addIssues(file, rows(await get(url)).map(readIssue).filter((i): i is Issue => i !== null && (held.has(`${i.s} ${i.open}`) || inTime(i, file.day)))); read++; } catch { /* Next run. */ }
  }
  file.list = file.list.filter((i) => now - Date.parse(i.open) < KEEP_MS);
  for (const i of file.list.filter((i) => i.open <= today && unread(i, today) && now - Date.parse(i.close) < 30 * 86_400_000).slice(0, most)) {
    try { const text = await get(detailUrl(i)); if (text) Object.assign(i, readDetail(JSON.parse(text) as NseDetail, i.at ?? i.hi, i.b)); } catch { /* Next run. */ }
  }
  const due = daysAfter(file.day, now);
  if (due.length) {
    const actions: CorporateAction[] = [];
    for (const url of actionsUrls(due[0], due.at(-1)!)) try { actions.push(...JSON.parse((await get(url)) ?? "[]") as CorporateAction[]); } catch { /* Worked out from the prices instead. */ }
    const splits = splitsByDay(actions);
    for (const day of due) {
      let text: string | null;
      try { text = await get(pricesUrl(day)); } catch { break; }
      if (!text || !isFor(day, text, "date1")) continue;
      const before = file.day;
      addDay(file, day, readPrices(text), splits.get(day));
      if (file.day !== before) added.push(day);
    }
  }
  if (read) file.builtAt = now;
  return { file, read, added };
}

export async function warmIssues() {
  const cookie = (await getNseCookie().catch(() => null)) ?? "";
  const get: Get = async (url) => {
    // One at a time, with a pause: NSE turns away whoever asks too fast.
    await new Promise((r) => setTimeout(r, 400));
    const r = await fetch(url, { headers: { "User-Agent": NSE_UA, Accept: "*/*", Referer: `${NSE_SITE}/market-data/all-upcoming-issues-ipo`, ...cookieFor(url, cookie) }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (r.status === 404) return null;
    const text = r.ok ? await r.text() : "";
    if (!text || /^\s*</.test(text)) throw new Error(`NSE ${r.status}`);
    return text;
  };
  const was = await getIssues(), { file, read, added } = await refreshIssues(was, get);
  if (read || added.length) await saveSnapshot(IPOS_KEY, file, TTL_SEC, 10 * 60);
  return { lists: read, added, day: file.day, issues: file.list.length };
}
