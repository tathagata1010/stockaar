// Lists each company's annual reports by year, with the link to NSE's copy. Writes
// lib/annual-reports-seed.json once at the end. Run once a year, in October, after the
// reports are filed: npm run annual-reports [-- --all | SYMBOL…]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NSE_SITE } from "../lib/nse-site";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { leftWords, NotRead, nseFetcher, nseQueue } = await import("./nse-queue.mts");
type Reports = import("../lib/annual-reports").ReportFile;

const OUT = "lib/annual-reports-seed.json";
const PARTIAL = path.join(os.tmpdir(), "stockaar-annual-reports.partial.json");
const read = (f: string): Reports => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const all = process.argv.includes("--all");
const only = new Set(process.argv.slice(2).filter((a) => !a.startsWith("--")).map((a) => a.toUpperCase()));
const fresh = read(PARTIAL);
const done = { ...read(OUT), ...fresh };
const latestDue = new Date().getUTCMonth() >= 9 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1;
const KEEP = 10;

const queue = nseQueue({ gapMs: 1000 });
await queue.rested();
const get = await nseFetcher(queue, `${NSE_SITE}/companies-listing/corporate-filings-annual-reports`);
const work = NSE_SYMBOLS.map((e) => e.symbol).filter((s) => (only.size ? only.has(s) : all ? !fresh[s] : !(done[s]?.[0]?.[0] >= latestDue)));
console.log(`${Object.keys(done).length} companies stored, reading ${work.length}`);
let ok = 0, none = 0, later = 0;
await Promise.all([1, 2].map(async () => {
  for (let s = work.shift(); s && !queue.stopped; s = work.shift()) {
    try {
      const t = await get(`${NSE_SITE}/api/annual-reports?index=equities&symbol=${encodeURIComponent(s)}`);
      let rows: { toYr?: string; fileName?: string }[] = [];
      try { const j = JSON.parse(t ?? "[]"); rows = Array.isArray(j) ? j : j.data ?? []; } catch { throw new NotRead(s); }
      const years = new Map<number, string>();
      // Newest first in the feed, so a revised report comes before the first one.
      for (const r of rows) { const y = Number(r.toYr); if (y > 2000 && /^https:\/\/\S+\.(pdf|zip)$/i.test(r.fileName ?? "") && !years.has(y)) years.set(y, r.fileName!); }
      if (years.size) { done[s] = fresh[s] = [...years].sort((a, b) => b[0] - a[0]).slice(0, KEEP); ok++; } else none++;
    } catch (e) {
      if (!(e instanceof NotRead)) throw e;
      later++;
      continue;
    }
    if ((ok + none) % 10 === 0) fs.writeFileSync(PARTIAL, JSON.stringify(fresh));
    if ((ok + none) % 50 === 0 || only.size) console.log(`${ok + none} read: ${ok} with reports, ${none} without`);
  }
}));
fs.writeFileSync(OUT, `{\n${Object.keys(done).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(done[k])}`).join(",\n")}\n}\n`);
if (later) fs.writeFileSync(PARTIAL, JSON.stringify(fresh)); else fs.rmSync(PARTIAL, { force: true });
console.log(`${later ? leftWords(queue, later + work.length) : "finished"}: ${ok} with reports, ${none} without; ${Object.keys(done).length} companies in ${OUT}`);
process.exit(later ? 3 : 0);
