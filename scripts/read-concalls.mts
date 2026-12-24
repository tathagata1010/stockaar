// Summarises the newest earnings call of every covered company, and compares what
// management expects now with what it expected on the call before. Writes only
// lib/concall-seed.json. Safe to stop and restart: finished companies are skipped.
// Run: npm run concalls            all companies
//      npm run concalls -- BEL TCS only these, read again
//      npm run concalls -- --all   every company again, after the reading rules change
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { fetchPdfText, fetchTranscript, LETTER } = await import("../lib/guidance/pdf");
const { readOutlook } = await import("../lib/guidance/transcripts");
const { concallParts, readConcall } = await import("../lib/guidance/concall");
const { THEMES } = await import("../lib/themes");
const { leftWords, NotRead, nseQueue, pdfReader } = await import("./nse-queue.mts");
const { pickModelChain, providerCredentials } = await import("../lib/ai/models");
type Concall = import("../lib/guidance/concall").Concall;
type LLMMessage = import("../lib/ai/chat").LLMMessage;

type Filing = { symbol: string; category: string; text_body: string | null; pdf_url: string; filed_at: string };
const OUT = "lib/concall-seed.json";
const DAYS = 230;
const again = process.argv.includes("--all");
const only = new Set(process.argv.slice(2).filter((s) => !s.startsWith("--")).map((s) => s.toUpperCase()));
// The app imports OUT, so writing it after every item made a running dev server rebuild
// without pause and stop serving pages. Progress goes to a file outside the project, and
// OUT is written once at the end. A stopped run picks up its progress next time.
const PARTIAL = path.join(os.tmpdir(), "stockaar-concalls.partial.json");
const readJson = (file: string) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});
/** What this run, and an earlier one that was stopped, has read so far. */
const fresh: Record<string, Concall> = readJson(PARTIAL);
const done: Record<string, Concall> = { ...readJson(OUT), ...fresh };
const names = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.name]));

/**
 * Free models answer "slow down" often. The app's own helper then rests the model for
 * five minutes, which suits a website but would make this job give up. Here we wait.
 */
const askFrom = (start: number) => async (messages: LLMMessage[], maxTokens: number): Promise<string | null> => {
  const chain = pickModelChain("extract");
  for (const cfg of [...chain.slice(start % chain.length), ...chain.slice(0, start % chain.length)]) {
    const { apiKey, baseURL } = providerCredentials(cfg.provider);
    let silent = 0;
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch(`${baseURL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: cfg.model, messages, max_tokens: maxTokens, temperature: 0, ...cfg.extra }),
        signal: AbortSignal.timeout(60_000),
      }).catch(() => null);
      // No answer at all, twice: this model is down, so use the next one instead of waiting.
      if (!res && ++silent >= 2) break;
      if (res?.ok) {
        const text = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content?.trim();
        if (text) return text;
      }
      const wait = res?.status === 429 ? Number(res.headers.get("retry-after") ?? 0) * 1000 || 15_000 * (attempt + 1) : 5_000 * (attempt + 1);
      if (res && res.status < 500 && res.status !== 429 && !res.ok) break; // A refusal will not change on retry.
      await new Promise((r) => setTimeout(r, Math.min(wait, 60_000)));
    }
  }
  return null;
};
const ask = askFrom(0);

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
const bySymbol = new Map<string, { calls: Filing[]; decks: Filing[] }>();
for (const [rows, key] of [[calls, "calls"], [decks, "decks"]] as const) {
  for (const f of rows) {
    if (!names.has(f.symbol) || (only.size && !only.has(f.symbol))) continue;
    const entry = bySymbol.get(f.symbol) ?? { calls: [], decks: [] };
    entry[key].push(f);
    bySymbol.set(f.symbol, entry);
  }
}
const wanted = new Set(THEMES.flatMap((t) => t.symbols));
const DAY = 86_400_000;
/**
 * The newest call, then a presentation from the same results, and only then an older call.
 * Transcripts are filed up to two months after a presentation on the same quarter.
 */
const inOrder = (f: { calls: Filing[]; decks: Filing[] }) => [...f.calls.slice(0, 3).map((c) => ["call", c, Date.parse(c.filed_at) + 60 * DAY] as const), ...f.decks.slice(0, 2).map((d) => ["presentation", d, Date.parse(d.filed_at)] as const)].sort((a, b) => b[2] - a[2]);
// A company read from a presentation, because its transcript had not been found, is read again once there is one.
const work = [...bySymbol].filter(([s, f]) => only.size || (again && !fresh[s]) || !done[s] || f.calls[0]?.filed_at > done[s].at || (done[s].kind === "presentation" && f.calls.length > 0) || Date.parse(f.decks[0]?.filed_at) - Date.parse(done[s].at) > 60 * DAY)
  .sort(([a], [b]) => Number(wanted.has(b)) - Number(wanted.has(a)));
console.log(`${calls.length} transcripts, ${decks.length} presentations; summarising ${work.length} companies`);

const QUARTER_GAP = 45 * DAY;
const save = () => fs.writeFileSync(PARTIAL, JSON.stringify(fresh));
const publish = (whole: boolean) => {
  fs.writeFileSync(OUT, `{\n${Object.keys(done).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(done[k])}`).join(",\n")}\n}\n`);
  if (whole) fs.rmSync(PARTIAL, { force: true });
};
let ok = 0;
let none = 0;
let later = 0;
const queue = nseQueue({ gapMs: 1500 });
const pdfText = pdfReader(queue, fetchPdfText);
await queue.rested();
// A filing never changes, so the words of each call are kept beside the progress file.
const KEPT = path.join(os.tmpdir(), "stockaar-transcripts");
fs.mkdirSync(KEPT, { recursive: true });
type Read = { text: string; url: string };
async function transcript(f: Filing): Promise<Read | null> {
  const file = path.join(KEPT, `${f.pdf_url.split("/").pop()!.replace(/[^\w.-]/g, "").slice(-120)}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const read = await pdfReader(queue, (url, onMiss) => fetchTranscript(url, f.filed_at, onMiss))(f.pdf_url);
  if (!read || read.text.length < LETTER) return null;
  fs.writeFileSync(file, JSON.stringify(read));
  return read;
}
async function readable(kind: "call" | "presentation", f: Filing): Promise<Read | null> {
  const read = kind === "call" ? await transcript(f) : await pdfText(f.pdf_url).then((text) => (text && text.length >= 1500 ? { text, url: f.pdf_url } : null));
  return read && concallParts(read.text).said.length >= 4 ? read : null;
}
/** How often a readable call is put to the models before it is left for the next run. */
const TRIES = 3;

await Promise.all(Array.from({ length: 8 }, async () => {
  for (let job = work.shift(); job && !queue.stopped; job = work.shift()) {
    const [symbol, found] = job;
    const list = found.calls;
    const company = names.get(symbol)!;
    let result: Concall | null = null;
    try {
    for (const [kind, filing] of inOrder(found)) {
      const read = await readable(kind, filing);
      if (!read) continue;
      // The call one quarter earlier, to see what changed.
      const earlier = kind === "call" ? list.find((p) => Date.parse(filing.filed_at) - Date.parse(p.filed_at) > QUARTER_GAP) : undefined;
      const before = earlier ? await readable("call", earlier) : null;
      const previous = before ? (await readOutlook(company, before.text, ask).catch(() => null)) ?? [] : [];
      // The free models sometimes give no answer, or one that fails the check. That says nothing
      // about the call, so another model is asked; an older call is never shown in its place.
      let answered = false;
      for (let n = 0; n < TRIES && !result?.headline.length; n++) {
        result = await readConcall({ company, text: read.text, kind, at: filing.filed_at, url: read.url, previous: previous.map(({ confidence: _c, ...p }) => p), previousAt: previous.length ? earlier!.filed_at : undefined }, askFrom(n));
        answered ||= !!result;
      }
      if (result?.headline.length) break;
      if (!answered) throw new NotRead("no model answered");
      result = null;
      if (done[symbol] && done[symbol].at >= filing.filed_at) break;
    }
    } catch (e) {
      if (!(e instanceof NotRead)) throw e;
      later++; // Not read, which is not the same as nothing to read. The next run tries again.
      continue;
    }
    if (result?.headline.length) { done[symbol] = fresh[symbol] = result; ok++; save(); } else none++;
    if ((ok + none) % 20 === 0 || only.size) console.log(`${ok + none} done: ${ok} summarised, ${none} without a usable filing${only.size ? ` (${symbol})` : ""}`);
  }
}));
// Turned away part of the way: keep the progress file, so that the next run carries on.
publish(later === 0);
console.log(`${later ? leftWords(queue, later + work.length) : "finished"}: ${ok} summarised, ${none} without a usable filing; ${Object.keys(done).length} companies in ${OUT}`);
process.exit(later ? 3 : 0);
