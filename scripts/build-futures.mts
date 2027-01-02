// Collects NSE's daily files on futures and options, who holds them, and the shares the
// exchange is watching, and writes the copies that ship with the app. The job after each
// close (lib/market-days.ts) adds the days since.
// Run: npx tsx scripts/build-futures.mts              download what is missing, then write
//      npx tsx scripts/build-futures.mts --assemble   only put together what is here
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NseRefused, NotRead, nseQueue } from "./nse-queue.mts";
import { addContracts, addFunds, addPeople, emptyFutures, KEEP_PEOPLE, readContracts, readFunds, readPeople } from "../lib/futures";
import { unzip } from "../lib/unzip";
import { follow, readWatch, type WatchFile } from "../lib/exchange-watch";
import { contractsUrl, peopleUrl, watchUrl } from "../lib/futures-days";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import type { IndexFile } from "../lib/index-days";
import { NSE_SITE } from "../lib/nse-site";

const KEPT = path.join(os.tmpdir(), "stockaar-futures");
fs.mkdirSync(KEPT, { recursive: true });
const index = JSON.parse(fs.readFileSync(new URL("../lib/index-days-seed.json", import.meta.url), "utf8")) as IndexFile;
const recent = index.days.slice(-KEEP_PEOPLE), weekly = index.weeks.filter((d) => d < recent[0]);
const STOCK_DAYS = 24, WATCH_DAYS = 22;
const jobs = [
  ...recent.slice(-STOCK_DAYS).map((d) => ["fo", d, contractsUrl(d)] as const),
  ...recent.slice(-WATCH_DAYS).map((d) => ["watch", d, watchUrl(d)] as const),
  ...[...recent, ...weekly.toReversed()].map((d) => ["people", d, peopleUrl(d)] as const),
];
const fileOf = (kind: string, d: string) => path.join(KEPT, `${kind}-${d}`);
const UA = { "User-Agent": "Mozilla/5.0", Referer: `${NSE_SITE}/all-reports` };
if (!process.argv.includes("--assemble")) {
  const due = jobs.filter(([k, d]) => !fs.existsSync(fileOf(k, d)));
  console.log(`${due.length} of ${jobs.length} files to download`);
  const queue = nseQueue({ gapMs: 800 });
  await queue.rested();
  let done = 0, none = 0, later = 0;
  await Promise.all([1, 2].map(async () => {
    for (let job = due.shift(); job && !queue.stopped; job = due.shift()) {
      const [kind, day, url] = job;
      try {
        await queue.run(async () => {
          const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(40_000) }).catch(() => { throw new NotRead(url); });
          if (r.status === 404) { none++; return; }
          if (r.status === 403 || r.status === 429) throw new NseRefused(url);
          if (!r.ok) throw new NotRead(url);
          fs.writeFileSync(fileOf(kind, day), Buffer.from(await r.arrayBuffer())); done++;
        });
      } catch (e) { if (!(e instanceof NotRead)) throw e; later++; }
      if ((done + none + later) % 100 === 0) console.log(`${done} saved, ${none} not published, ${later} to try again, ${due.length} left`);
    }
  }));
  console.log(`${done} saved, ${none} not published, ${later + due.length} left`);
  const cash = await fetch(`${NSE_SITE}/api/fiidiiTradeReact`, { headers: UA }).then((r) => r.json()).catch(() => null);
  if (readFunds(cash)) fs.writeFileSync(fileOf("funds", readFunds(cash)!.day), JSON.stringify(cash));
}

const read = (kind: string, d: string) => (fs.existsSync(fileOf(kind, d)) ? fs.readFileSync(fileOf(kind, d)) : null);
const file = emptyFutures();
for (const d of [...weekly, ...recent]) { const b = read("people", d), p = b && readPeople(b.toString("utf8"), d); if (p) addPeople(file, d, p, { daily: d >= recent[0] }); }
for (const d of recent.slice(-STOCK_DAYS)) { const b = read("fo", d), c = b && readContracts(unzip(b)); if (c && c.day === d) addContracts(file, c); }
for (const f of fs.readdirSync(KEPT).filter((x) => x.startsWith("funds-")).sort()) { const v = readFunds(JSON.parse(fs.readFileSync(path.join(KEPT, f), "utf8"))); if (v) addFunds(file, v); }
let watch: WatchFile | null = null;
const known = new Set(NSE_SYMBOLS.map((s) => s.symbol));
for (const d of recent.slice(-WATCH_DAYS)) { const b = read("watch", d), w = b && readWatch(b.toString("utf8"), d, known); if (w) watch = follow(watch, w); }
if (!file.days.length || !file.people.days.length || !watch) throw new Error("Nothing to write");
for (const [name, value] of [["futures", file], ["exchange-watch", watch]] as const) {
  const text = JSON.stringify(value); fs.writeFileSync(new URL(`../lib/${name}-seed.json`, import.meta.url), text); console.log(`${name}-seed.json: ${Math.round(text.length / 1024)} KB`);
}
console.log(`${file.days.length} days of ${Object.keys(file.oi).length} stocks to ${file.days.at(-1)}; bets over ${file.people.weeks.length} weeks from ${file.people.weeks[0]}; ${Object.keys(watch.rows).length} watched on ${watch.day}`);
