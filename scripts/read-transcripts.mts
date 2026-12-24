// Reads the newest call transcript (or presentation) of every covered company and
// saves what management expects to lib/outlook-seed.json. Safe to stop and restart:
// companies already read are skipped. It reads the filings table and writes only that file.
// Run: npm run transcripts            all companies
//      npm run transcripts -- BEL HAL  only these
import fs from "node:fs";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { fetchPdfText } = await import("../lib/guidance/pdf");
const { NotRead, nseQueue, pdfReader } = await import("./nse-queue.mts");
const { readOutlook, isQuestion, squash } = await import("../lib/guidance/transcripts");
const { THEMES } = await import("../lib/themes");

type Filing = { symbol: string; category: string; text_body: string | null; pdf_url: string; filed_at: string };
type Entry = { at: string; url: string; kind: "call" | "presentation"; items: { metric: string; direction: string; value_text?: string | null; timeframe?: string | null; quote: string }[] };

const OUT = "lib/outlook-seed.json";
const DAYS = 220;
const only = new Set(process.argv.slice(2).map((s) => s.toUpperCase()));
const done: Record<string, Entry> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const names = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.name]));

const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/filings`;
const headers = { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` };
async function list(filter: string): Promise<Filing[]> {
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const all: Filing[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${base}?select=symbol,category,text_body,pdf_url,filed_at&pdf_url=not.is.null&filed_at=gte.${since}&${filter}&order=filed_at.desc`, { headers: { ...headers, Range: `${from}-${from + 999}` } });
    const page = (await res.json()) as Filing[];
    if (!Array.isArray(page)) throw new Error(JSON.stringify(page).slice(0, 200));
    all.push(...page);
    if (page.length < 1000) return all;
  }
}

const [calls, decks] = await Promise.all([list("text_body=ilike.*transcript*"), list("category=eq.investor_presentation")]);
const queue = new Map<string, { f: Filing; kind: Entry["kind"] }[]>();
for (const [rows, kind] of [[calls, "call"], [decks, "presentation"]] as const) {
  for (const f of rows) {
    if (!names.has(f.symbol) || (only.size && !only.has(f.symbol))) continue;
    if (!only.size && done[f.symbol] && done[f.symbol].at >= f.filed_at) continue;
    const tries = queue.get(f.symbol) ?? [];
    // The newest two of each kind: a covering letter or a scanned copy is sometimes filed first.
    if (tries.filter((t) => t.kind === kind).length < 2) queue.set(f.symbol, [...tries, { f, kind }]);
  }
}
console.log(`${calls.length} transcripts and ${decks.length} presentations filed; reading ${queue.size} companies`);

// Companies in a theme come first, because people ask for those by name.
const wanted = new Set(THEMES.flatMap((t) => t.symbols));
const work = [...queue].sort(([a], [b]) => Number(wanted.has(b)) - Number(wanted.has(a)));
let read = 0;
let empty = 0;
let failed = 0;
// Runs over older entries too, so a better filter cleans what was read before it.
for (const [symbol, e] of Object.entries(done)) {
  e.items = e.items.map((i) => ({ ...i, quote: squash(i.quote) })).filter((i) => !isQuestion(i.quote));
  if (!e.items.length) delete done[symbol];
}
let later = 0;
const nse = nseQueue({ gapMs: 1500 });
const pdfText = pdfReader(nse, fetchPdfText);
await nse.rested();
const save = () => fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(done).sort()), null, 0).replace(/\},"/g, '},\n"') + "\n");

await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = work.shift(); job && !nse.stopped; job = work.shift()) {
    const [symbol, tries] = job;
    let entry: Entry | null = null;
    let answered = false;
    try {
    for (const { f, kind } of tries) {
      const text = await pdfText(f.pdf_url);
      if (!text || text.length < (kind === "call" ? 6000 : 1500)) continue;
      // Free models say "slow down" often. Waiting costs minutes; giving up costs the company.
      let items = await readOutlook(names.get(symbol)!, text);
      for (let wait = 15; !items && wait <= 60; wait *= 2) {
        await new Promise((r) => setTimeout(r, wait * 1000));
        items = await readOutlook(names.get(symbol)!, text);
      }
      if (!items) continue;
      answered = true;
      if (!items.length) continue;
      entry = { at: f.filed_at, url: f.pdf_url, kind, items: items.map(({ confidence: _c, ...it }) => it) };
      break;
    }
    } catch (e) {
      if (!(e instanceof NotRead)) throw e;
      later++; // Not read, which is not the same as nothing said. The next run tries again.
      continue;
    }
    if (entry) { done[symbol] = entry; read++; save(); } else if (answered) empty++; else failed++;
    const n = read + empty + failed;
    if (n % 25 === 0 || only.size) console.log(`${n}/${queue.size} read ${read}, nothing said ${empty}, unreadable ${failed}${only.size ? ` ${symbol} ${entry?.items.length ?? 0}` : ""}`);
  }
}));
console.log(`${later ? `NSE refused us, ${later + work.length} companies left for the next run` : "finished"}: read ${read}, nothing said ${empty}, unreadable ${failed}; ${Object.keys(done).length} companies in ${OUT}`);
process.exit(later ? 3 : 0);
