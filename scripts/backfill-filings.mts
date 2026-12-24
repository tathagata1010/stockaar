// Fills gaps in the stored filings from NSE's own archive, a day at a time. The hourly
// job rechecks the past three weeks by itself; use this after a longer outage.
// Keeps only what a stock page shows (transcripts, recordings, presentations and press
// releases) for the companies we cover, and never changes a filing already stored.
// Run: npm run filings -- 2026-07-01 2026-12-22          count what is missing
//      npm run filings -- 2026-07-01 2026-12-22 --save   and store it
import fs from "node:fs";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { ddmmyyyy, fetchNseFilings, getCookieHeader } = await import("../lib/guidance/nse");
const { nseToRow } = await import("../lib/guidance/rows");

const [first, last] = process.argv.slice(2).filter((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
if (!first || !last) throw new Error("Give two dates, such as 2026-07-01 2026-12-22");
const save = process.argv.includes("--save");
const covered = new Set(NSE_SYMBOLS.map((e) => e.symbol));
const SHOWN = /transcript|recording|presentation|press release|media release|shareholder'?s'? letter/i;
// Old filings are read in bulk by `npm run concalls`, so the hourly job should not spend
// its small batch on them. Recent ones are left for it.
const fresh = Date.now() - 14 * 86_400_000;

const days: string[] = [];
for (let t = Date.parse(`${first}T00:00:00Z`); t <= Date.parse(`${last}T00:00:00Z`); t += 86_400_000) days.push(ddmmyyyy(new Date(t)));

const cookie = await getCookieHeader();
const found: ReturnType<typeof nseToRow>[] = [];
const empty: string[] = [];
const queue = [...days];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let day = queue.shift(); day; day = queue.shift()) {
    const filings = await fetchNseFilings({ fromDate: day, toDate: day, cookie });
    if (!filings.length) empty.push(day);
    for (const f of filings) {
      if (!covered.has(f.symbol) || !f.pdfUrl || !SHOWN.test(`${f.headline} ${f.body}`)) continue;
      found.push({ ...nseToRow(f), status: Date.parse(f.filedAt) < fresh ? "skipped" : "pending" });
    }
    await new Promise((r) => setTimeout(r, 250));
  }
}));
console.log(`${days.length} days read, ${empty.length} without filings${empty.length ? ` (${empty.slice(0, 12).join(", ")}${empty.length > 12 ? ", …" : ""})` : ""}`);

const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/filings`;
const headers = { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" };
const ids = found.map((f) => f.source_id);
const stored = new Set<string>();
for (let i = 0; i < ids.length; i += 150) {
  const res = await fetch(`${base}?select=source_id&source=eq.NSE&source_id=in.(${ids.slice(i, i + 150).map((id) => `"${id}"`).join(",")})`, { headers });
  if (!res.ok) throw new Error(`reading stored filings: ${res.status} ${(await res.text()).slice(0, 160)}`);
  for (const r of (await res.json()) as { source_id: string }[]) stored.add(r.source_id);
}
const missing = found.filter((f) => !stored.has(f.source_id));
const transcripts = missing.filter((f) => /transcript/i.test(f.text_body ?? ""));
console.log(`${found.length} filings worth showing, ${missing.length} missing here, of which ${transcripts.length} transcripts from ${new Set(transcripts.map((t) => t.symbol)).size} companies`);

if (save) {
  let done = 0;
  for (let i = 0; i < missing.length; i += 200) {
    const res = await fetch(`${base}?on_conflict=source,source_id`, { method: "POST", headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(missing.slice(i, i + 200)) });
    if (!res.ok) throw new Error(`after ${done} stored: ${res.status} ${(await res.text()).slice(0, 200)}`);
    done += Math.min(200, missing.length - i);
  }
  console.log(`${done} stored`);
} else console.log("nothing stored; add --save to store them");
process.exit(0);
