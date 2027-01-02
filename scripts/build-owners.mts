// Collects who owns each company, from its last two quarterly ownership filings, and a
// year of disclosures by large holders and promoters. Writes lib/owners-seed.json once at
// the end; progress is kept outside the project, so it can be stopped and started again.
// Run after each quarter's filings (about the 21st of Jan, Apr, Jul and Oct):
//   npm run owners            companies with something new
//   npm run owners -- --all   everything again
//   npm run owners -- TITAN   only these
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NSE_SITE } from "../lib/nse-site";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { parseNseDate } = await import("../lib/shareholding");
const { joinQuarters, parseOwners } = await import("../lib/owners");
const { leftWords, NotRead, nseFetcher, nseQueue } = await import("./nse-queue.mts");
type Owners = import("../lib/owners").Owners;

const OUT = "lib/owners-seed.json";
const PARTIAL = path.join(os.tmpdir(), "stockaar-owners.partial.json");
const read = (f: string): Record<string, Owners> => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const all = process.argv.includes("--all");
const only = new Set(process.argv.slice(2).filter((a) => !a.startsWith("--")).map((a) => a.toUpperCase()));
const fresh = read(PARTIAL);
const done = { ...read(OUT), ...fresh };
/** Quarter-end a complete collection would have by now; filings are due 21 days after it. */
const due = (() => { const d = new Date(Date.now() - 25 * 86_400_000); return new Date(Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 0)).toISOString().slice(0, 10); })();

const queue = nseQueue({ gapMs: 1000 });
await queue.rested();
const get = await nseFetcher(queue, `${NSE_SITE}/companies-listing/corporate-filings-shareholding-pattern`);

async function company(symbol: string): Promise<Owners | null> {
  const t = await get(`${NSE_SITE}/api/corporate-share-holdings-master?index=equities&symbol=${encodeURIComponent(symbol)}`);
  let rows: { xbrl?: string; date?: string; pr_and_prgrp?: string }[] = [];
  try { const j = JSON.parse(t ?? "[]"); rows = Array.isArray(j) ? j : j.data ?? []; } catch { throw new NotRead(symbol); }
  // The newest filing for each quarter; a corrected one is filed later for the same date.
  const byDate = new Map<string, string>();
  for (const r of rows) if (r.date && /\.xml$/i.test(r.xbrl ?? "") && !byDate.has(r.date)) byDate.set(r.date, r.xbrl!);
  const [now, then] = [...byDate].sort(([a], [b]) => parseNseDate(b) - parseNseDate(a));
  if (!now) return null;
  const load = async (url: string) => { const xml = await get(url); return xml ? parseOwners(xml) : null; };
  const latest = await load(now[1]);
  if (!latest) return null;
  const together = (date?: string) => { const v = rows.find((r) => date && r.date === date)?.pr_and_prgrp?.trim(); return v && Number.isFinite(Number(v)) ? Number(v) : null; };
  const [held, was] = [together(now[0]), together(then?.[0])];
  return { ...joinQuarters(latest, then ? await load(then[1]) : null, now[1]), ...(held === null ? {} : { promoters: [held, was] as [number, number | null] }) };
}

const work = NSE_SYMBOLS.map((e) => e.symbol).filter((s) => (only.size ? only.has(s) : all ? !fresh[s] : !done[s] || done[s].at < due));
console.log(`${Object.keys(done).length} companies stored, reading ${work.length}`);
let ok = 0, none = 0, later = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let s = work.shift(); s && !queue.stopped; s = work.shift()) {
    let o: Owners | null = null;
    try { o = await company(s); } catch (e) {
      if (!(e instanceof NotRead)) throw e;
      later++; // Not read, which is not the same as nothing filed. The next run tries again.
      continue;
    }
    if (o) { done[s] = fresh[s] = o; ok++; } else none++;
    if ((ok + none) % 10 === 0) fs.writeFileSync(PARTIAL, JSON.stringify(fresh));
    if ((ok + none) % 50 === 0 || only.size) console.log(`${ok + none} read: ${ok} with owners, ${none} without`);
  }
}));
fs.writeFileSync(OUT, `{\n${Object.keys(done).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(done[k])}`).join(",\n")}\n}\n`);
if (later) fs.writeFileSync(PARTIAL, JSON.stringify(fresh)); else fs.rmSync(PARTIAL, { force: true });
console.log(`${later ? leftWords(queue, later + work.length) : "finished"}: ${ok} with owners, ${none} without; ${Object.keys(done).length} companies in ${OUT}`);
process.exit(later ? 3 : 0);
