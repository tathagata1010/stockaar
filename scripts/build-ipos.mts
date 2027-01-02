// Rebuilds the year of new listings that ships with the app (lib/ipos-seed.json): NSE's list,
// one page per issue and the daily price files that `npm run days` keeps. The site then adds
// what is new by itself (lib/ipo-data.ts), so this is only needed when the rules change.
// Run: npm run ipos. It can be stopped and started again.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { nseFetcher, nseQueue, NotRead } from "./nse-queue.mts";
import { actionsUrls, detailUrl, LISTS, pricesUrl } from "../lib/ipo-data";
import { addDay, addIssues, readDetail, readIssue, readPrices, type Issue, type IssueFile, type NseDetail, type NseIssue } from "../lib/ipos";
import { isFor, splitsByDay, type CorporateAction } from "../lib/stock-days";
import { NSE_SITE } from "../lib/nse-site";

const TMP = os.tmpdir(), DAYS = path.join(TMP, "stockaar-days"), HELD = path.join(TMP, "stockaar-ipos.partial.json");
const details: Record<string, NseDetail> = fs.existsSync(HELD) ? JSON.parse(fs.readFileSync(HELD, "utf8")) : {};
const queue = nseQueue({ gapMs: 1200 });
await queue.rested();
const get = await nseFetcher(queue, `${NSE_SITE}/market-data/all-upcoming-issues-ipo`);

const priced = (day: string) => path.join(DAYS, `stocks-${day}.csv.gz`), today = new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);
let days = fs.readdirSync(DAYS).filter((f) => f.startsWith("stocks-")).map((f) => f.slice(7, -7)).sort();
for (let t = Date.parse(days.at(-1)!) + 86_400_000; t <= Date.parse(today); t += 86_400_000) {
  const day = new Date(t).toISOString().slice(0, 10), text = await get(pricesUrl(day)).catch(() => null);
  if (text && isFor(day, text, "date1")) { fs.writeFileSync(priced(day), gzipSync(text)); console.log(`prices of ${day}`); }
}
days = fs.readdirSync(DAYS).filter((f) => f.startsWith("stocks-")).map((f) => f.slice(7, -7)).sort().slice(-256);

// The day before the first one is the starting point: only what opened after it can be followed from its first day.
const file: IssueFile = { builtAt: Date.now(), day: days[0], list: [] };
for (const url of LISTS) addIssues(file, (JSON.parse((await get(url)) ?? "[]") as NseIssue[]).map(readIssue).filter((i): i is Issue => i !== null && i.open > days[0]));
const due = file.list.filter((i) => i.open <= today && (!details[`${i.s} ${i.open}`] || i.close >= today));
console.log(`${file.list.length} issues since ${days[0]}, ${due.length} pages to read`);
let n = 0;
for (const i of due) {
  try { const text = await get(detailUrl(i)); if (text) { const d = JSON.parse(text) as NseDetail; details[`${i.s} ${i.open}`] = { issueInfo: d.issueInfo, activeCat: d.activeCat, bidDetails: d.bidDetails?.filter((r) => r.category === "Total") }; } }
  catch (e) { if (!(e instanceof NotRead)) throw e; }
  if (++n % 25 === 0 || queue.stopped) { fs.writeFileSync(HELD, JSON.stringify(details)); console.log(`${n} of ${due.length}`); }
  if (queue.stopped) { console.log("NSE refused us. Run this again in an hour."); process.exit(3); }
}
fs.writeFileSync(HELD, JSON.stringify(details));

const actions: CorporateAction[] = [];
for (let t = Date.parse(days[0]); t <= Date.now(); t += 60 * 86_400_000)
  for (const url of actionsUrls(new Date(t).toISOString().slice(0, 10), new Date(Math.min(Date.now(), t + 59 * 86_400_000)).toISOString().slice(0, 10))) actions.push(...JSON.parse((await get(url)) ?? "[]") as CorporateAction[]);
const splits = splitsByDay(actions);
for (const i of file.list) { const d = details[`${i.s} ${i.open}`]; if (d) Object.assign(i, readDetail(d, i.at ?? i.hi, i.b)); }
for (const day of days) addDay(file, day, readPrices(gunzipSync(fs.readFileSync(priced(day))).toString("utf8")), splits.get(day));
const out = fileURLToPath(new URL("../lib/ipos-seed.json", import.meta.url));
fs.writeFileSync(out, JSON.stringify(file));
console.log(`${file.list.length} issues, ${file.list.filter((i) => i.on).length} listed, prices to ${file.day}, ${Math.round(fs.statSync(out).size / 1024)} KB`);
process.exit(0);
