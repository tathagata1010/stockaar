// Collects results as filed with NSE for every company: about nine financial years, ten
// quarters and the business segments. Writes lib/filed-results-seed.json once at the end;
// progress is kept outside the project, so it can be stopped and started again.
// Run after each results season: npm run results            companies with something new
//                                npm run results -- --all   everything again
//                                npm run results -- TITAN   only these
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
const { assemble, parseFiling } = await import("../lib/filed-results");
type Filed = import("../lib/filed-results").Filed;

const OUT = "lib/filed-results-seed.json";
const PARTIAL = path.join(os.tmpdir(), "stockaar-filed-results.partial.json");
const read = (f: string): Record<string, Filed> => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {});
const all = process.argv.includes("--all");
const only = new Set(process.argv.slice(2).filter((a) => !a.startsWith("--")).map((a) => a.toUpperCase()));
const fresh = read(PARTIAL);
const done = { ...read(OUT), ...fresh };
const lenders = new Set(NSE_SYMBOLS.filter((e) => e.sector === "Banks").map((e) => e.symbol));
/** Quarters asked for one by one; older ones come only as full years. */
const OLDEST_QUARTER = Date.parse("2024-06-15");
const WORKERS = 3;

const queue = nseQueue({ gapMs: 1000 });
await queue.rested();
const get = await nseFetcher(queue, `${NSE_SITE}/companies-listing/corporate-filings-financial-results`);
type Row = { consolidated: string; xbrl?: string; ixbrl?: string; toDate?: string; qe_Date?: string; broadCastDate?: string; broadcast_Date?: string };
async function list(what: string): Promise<Row[]> {
  const t = await get(`${NSE_SITE}/api/${what}`);
  try { const j = JSON.parse(t ?? "[]"); return ((Array.isArray(j) ? j : j.data) ?? []).filter((r: Row) => /\.xml$/i.test(r.xbrl ?? "")); } catch { throw new NotRead(what); }
}
// A filing never changes, so each is downloaded once and its figures kept beside the
// progress file. Bump the folder's version when parseFiling reads something new.
const KEPT = path.join(os.tmpdir(), "stockaar-filings-v1");
fs.mkdirSync(KEPT, { recursive: true });
async function parsed(url: string): Promise<ReturnType<typeof parseFiling> | null> {
  const file = path.join(KEPT, `${url.split("/").pop()!.replace(/[^\w.-]/g, "")}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const text = await get(url);
  if (!text) return null;
  const out = parseFiling(text);
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}
const isWhole = (r: Row) => /^cons/i.test(r.consolidated);
const when = (r: Row) => Date.parse(r.qe_Date ?? r.toDate ?? "");
/** NSE leaves the date out of most corrected filings; the file's own name ends in it. */
const filed = (r: Row) => {
  const listed = Date.parse((r.broadcast_Date ?? r.broadCastDate ?? "").replace(/-/g, " "));
  const m = r.xbrl?.match(/_(\d{2})(\d{2})(20\d{2})\d{6}(?:_|\.)/);
  return Number.isFinite(listed) ? listed : m ? Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : NaN;
};

async function company(symbol: string): Promise<Filed | null> {
  const s = encodeURIComponent(symbol);
  const [now, quarterly, annual] = await Promise.all([
    list(`integrated-filing-results?index=equities&symbol=${s}&period_ended=all&type=Integrated%20Filing-%20Financials`),
    list(`corporates-financial-results?index=equities&symbol=${s}&period=Quarterly`),
    list(`corporates-financial-results?index=equities&symbol=${s}&period=Annual`),
  ]);
  const every = [...now, ...quarterly, ...annual];
  if (!every.length) return null;
  // One basis throughout: group figures when the newest filing has them.
  const newest = Math.max(...every.map(when).filter(Number.isFinite));
  const whole = every.some((r) => isWhole(r) && when(r) === newest);
  const fits = (r: Row) => isWhole(r) === whole;
  // NSE's yearly list skips some years (HDFC Bank's 2021). The filing for the last quarter
  // of the year holds the whole year too, so it stands in.
  const listed = new Set(annual.filter(fits).map(when));
  const closes = new Set([2, ...[...listed].map((t) => new Date(t).getMonth())]);
  const chosen = [...now.filter(fits), ...quarterly.filter((r) => fits(r) && (when(r) >= OLDEST_QUARTER || (closes.has(new Date(when(r)).getMonth()) && !listed.has(when(r))))), ...annual.filter(fits)];
  // A corrected filing replaces the first one for the same period.
  const latest = new Map<string, Row>();
  for (const r of chosen) { const k = `${when(r)}|${annual.includes(r)}`; const had = latest.get(k); if (!had || (filed(r) || 0) > (filed(had) || 0)) latest.set(k, r); }
  const rows = [...latest.values()].sort((a, b) => when(b) - when(a) || (filed(b) || 0) - (filed(a) || 0));
  const files = await Promise.all(rows.map((r) => parsed(r.xbrl!)));
  return assemble(files.filter((f) => f !== null), whole ? "consolidated" : "standalone", rows.find((r) => r.ixbrl)?.ixbrl);
}

const work = NSE_SYMBOLS.map((e) => e.symbol).filter((s) => (only.size ? only.has(s) : all ? !fresh[s] : !done[s]));
console.log(`${Object.keys(done).length} companies stored, reading ${work.length}`);
let ok = 0, none = 0, later = 0;
const missed: string[] = [];
await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let s = work.shift(); s && !queue.stopped; s = work.shift()) {
    let f: Filed | null = null;
    try { f = await company(s); } catch (e) {
      if (!(e instanceof NotRead)) throw e;
      later++; // Not read, which is not the same as nothing filed. The next run tries again.
      continue;
    }
    // A few old bank filings hold a profit no neighbouring year supports; better none than wrong.
    const [y0, y1] = f?.years ?? [];
    if (f && lenders.has(s) && y0?.p && y0.s && y1?.p && y1.s && y0.p / y0.s > (y1.p / y1.s) * 1.6) f.years.shift();
    if (f) { done[s] = fresh[s] = f; ok++; } else { none++; missed.push(s); }
    if ((ok + none) % 10 === 0) fs.writeFileSync(PARTIAL, JSON.stringify(fresh));
    if ((ok + none) % 25 === 0 || only.size) console.log(`${ok + none} read: ${ok} with results, ${none} without`);
  }
}));
fs.writeFileSync(OUT, `{\n${Object.keys(done).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(done[k])}`).join(",\n")}\n}\n`);
// Turned away part of the way: keep the progress file, so that the next run carries on.
if (later) fs.writeFileSync(PARTIAL, JSON.stringify(fresh)); else fs.rmSync(PARTIAL, { force: true });
console.log(`${later ? leftWords(queue, later + work.length) : "finished"}: ${ok} with results, ${none} without${missed.length ? ` (${missed.slice(0, 30).join(" ")})` : ""}; ${Object.keys(done).length} companies in ${OUT}`);
process.exit(later ? 3 : 0);
