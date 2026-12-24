// Summarises each company's newest press releases and investor presentations in plain
// words. Writes only lib/doc-notes-seed.json. Safe to stop and restart: finished
// documents are skipped. Companies in a theme go first, then the rest.
// Run: npm run documents             all companies
//      npm run documents -- BEL TCS  only these
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { fetchPdfText } = await import("../lib/guidance/pdf");
const { leftWords, NotRead, nseQueue, pdfReader } = await import("./nse-queue.mts");
const { isLikelyNoise } = await import("../lib/guidance/nse");
const { readDocument } = await import("../lib/guidance/document");
const { THEMES } = await import("../lib/themes");
const { pickModelChain, providerCredentials } = await import("../lib/ai/models");
type DocNote = import("../lib/guidance/document").DocNote;
type LLMMessage = import("../lib/ai/chat").LLMMessage;

type Filing = { symbol: string; category: string; headline: string | null; text_body: string | null; pdf_url: string; filed_at: string };
const OUT = "lib/doc-notes-seed.json";
const DAYS = 150;
const PER_COMPANY = { press_release: 2, investor_presentation: 1 } as const;
const only = new Set(process.argv.slice(2).map((s) => s.toUpperCase()));
// The app imports OUT, so writing it after every item made a running dev server rebuild
// without pause and stop serving pages. Progress goes to a file outside the project, and
// OUT is written once at the end. A stopped run picks up its progress next time.
const PARTIAL = path.join(os.tmpdir(), "stockaar-doc-notes.partial.json");
const readJson = (file: string) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});
const done: Record<string, DocNote> = { ...readJson(OUT), ...readJson(PARTIAL) };
const tried = new Set<string>();
const names = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.name]));

/** Waits out "slow down" answers instead of giving up, unlike the website's helper. */
async function ask(messages: LLMMessage[], maxTokens: number): Promise<string | null> {
  for (const cfg of pickModelChain("extract")) {
    const { apiKey, baseURL } = providerCredentials(cfg.provider);
    let silent = 0;
    for (let attempt = 0; attempt < 5; attempt++) {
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
      if (res && res.status < 500 && res.status !== 429 && !res.ok) break;
      const wait = res?.status === 429 ? Number(res.headers.get("retry-after") ?? 0) * 1000 || 15_000 * (attempt + 1) : 5_000 * (attempt + 1);
      await new Promise((r) => setTimeout(r, Math.min(wait, 60_000)));
    }
  }
  return null;
}

const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/filings`;
const headers = { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` };
async function list(category: string): Promise<Filing[]> {
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
  const all: Filing[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${base}?select=symbol,category,headline,text_body,pdf_url,filed_at&pdf_url=not.is.null&filed_at=gte.${since}&category=eq.${category}&order=filed_at.desc`, { headers: { ...headers, Range: `${from}-${from + 999}` } });
    const page = (await res.json()) as Filing[];
    if (!Array.isArray(page)) throw new Error(JSON.stringify(page).slice(0, 200));
    all.push(...page);
    if (page.length < 1000) return all;
  }
}

const filings = (await Promise.all(Object.keys(PER_COMPANY).map(list))).flat()
  .filter((f) => names.has(f.symbol) && (!only.size || only.has(f.symbol)))
  .filter((f) => !/transcript|recording/i.test(f.text_body ?? "") && !isLikelyNoise(f.headline ?? "", f.text_body ?? ""));
const picked = new Map<string, number>();
const wanted = new Set(THEMES.flatMap((t) => t.symbols));
const work = filings
  .filter((f) => {
    const key = `${f.symbol}:${f.category}`;
    const n = picked.get(key) ?? 0;
    if (n >= PER_COMPANY[f.category as keyof typeof PER_COMPANY]) return false;
    picked.set(key, n + 1);
    return !done[f.pdf_url];
  })
  .sort((a, b) => Number(wanted.has(b.symbol)) - Number(wanted.has(a.symbol)) || b.filed_at.localeCompare(a.filed_at));
console.log(`${filings.length} documents found; summarising ${work.length}`);

const save = () => fs.writeFileSync(PARTIAL, JSON.stringify(done));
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
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let f = work.shift(); f && !queue.stopped; f = work.shift()) {
    if (tried.has(f.pdf_url)) continue;
    tried.add(f.pdf_url);
    let text: string | null = null;
    try { text = await pdfText(f.pdf_url); } catch (e) {
      if (!(e instanceof NotRead)) throw e;
      later++; // Not read, which is not the same as empty. The next run tries again.
      continue;
    }
    const kind = f.category === "investor_presentation" ? "Investor presentation" : "Press release";
    const note = text && text.length >= 400 ? await readDocument({ company: names.get(f.symbol)!, kind, text, at: f.filed_at, url: f.pdf_url }, ask) : null;
    if (note) { done[f.pdf_url] = note; ok++; save(); } else none++;
    if ((ok + none) % 25 === 0) console.log(`${ok + none} done: ${ok} summarised, ${none} unreadable or empty`);
  }
}));
publish(later === 0);
console.log(`${later ? leftWords(queue, later + work.length, "documents") : "finished"}: ${ok} summarised, ${none} unreadable or empty; ${Object.keys(done).length} documents in ${OUT}`);
process.exit(later ? 3 : 0);
