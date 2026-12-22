// Summarises the newest earnings call of every covered company, and compares what
// management expects now with what it expected on the call before. Writes only
// lib/concall-seed.json. Safe to stop and restart: finished companies are skipped.
// Run: npm run concalls            all companies
//      npm run concalls -- BEL TCS only these, read again
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { NSE_SYMBOLS } = await import("../lib/nse-symbols");
const { fetchPdfText } = await import("../lib/guidance/pdf");
const { readOutlook } = await import("../lib/guidance/transcripts");
const { readConcall } = await import("../lib/guidance/concall");
const { THEMES } = await import("../lib/themes");
const { pickModelChain, providerCredentials } = await import("../lib/ai/models");
type Concall = import("../lib/guidance/concall").Concall;
type LLMMessage = import("../lib/ai/chat").LLMMessage;

type Filing = { symbol: string; category: string; text_body: string | null; pdf_url: string; filed_at: string };
const OUT = "lib/concall-seed.json";
const DAYS = 230;
const only = new Set(process.argv.slice(2).map((s) => s.toUpperCase()));
// The app imports OUT, so writing it after every item made a running dev server rebuild
// without pause and stop serving pages. Progress goes to a file outside the project, and
// OUT is written once at the end. A stopped run picks up its progress next time.
const PARTIAL = path.join(os.tmpdir(), "stockaar-concalls.partial.json");
const readJson = (file: string) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});
const done: Record<string, Concall> = { ...readJson(OUT), ...readJson(PARTIAL) };
const names = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.name]));

/**
 * Free models answer "slow down" often. The app's own helper then rests the model for
 * five minutes, which suits a website but would make this job give up. Here we wait.
 */
async function ask(messages: LLMMessage[], maxTokens: number): Promise<string | null> {
  for (const cfg of pickModelChain("extract")) {
    const { apiKey, baseURL } = providerCredentials(cfg.provider);
    for (let attempt = 0; attempt < 6; attempt++) {
      const res = await fetch(`${baseURL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: cfg.model, messages, max_tokens: maxTokens, temperature: 0, ...cfg.extra }),
        signal: AbortSignal.timeout(90_000),
      }).catch(() => null);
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
}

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
const work = [...bySymbol].filter(([s, f]) => only.size || !done[s] || f.calls[0]?.filed_at > done[s].at)
  .sort(([a], [b]) => Number(wanted.has(b)) - Number(wanted.has(a)));
console.log(`${calls.length} transcripts, ${decks.length} presentations; summarising ${work.length} companies`);

const QUARTER_GAP = 45 * 86_400_000;
const save = () => fs.writeFileSync(PARTIAL, JSON.stringify(done));
const publish = () => {
  fs.writeFileSync(OUT, `{\n${Object.keys(done).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(done[k])}`).join(",\n")}\n}\n`);
  fs.rmSync(PARTIAL, { force: true });
};
let ok = 0;
let none = 0;
async function readable(f: Filing, min: number) {
  const text = await fetchPdfText(f.pdf_url);
  return text && text.length >= min ? text : null;
}

await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job = work.shift(); job; job = work.shift()) {
    const [symbol, { calls: list, decks: deckList }] = job;
    const company = names.get(symbol)!;
    let result: Concall | null = null;
    // The newest readable transcript; a presentation only when there is none.
    for (const [i, f] of [...list.slice(0, 3).map((f) => ["call", f] as const), ...deckList.slice(0, 2).map((f) => ["presentation", f] as const)].entries()) {
      const [kind, filing] = f;
      if (kind === "presentation" && result) break;
      const text = await readable(filing, kind === "call" ? 6000 : 1500);
      if (!text) continue;
      // The call one quarter earlier, to see what changed.
      const earlier = kind === "call" ? list.slice(i + 1).find((p) => Date.parse(filing.filed_at) - Date.parse(p.filed_at) > QUARTER_GAP) : undefined;
      const earlierText = earlier ? await readable(earlier, 6000) : null;
      const previous = earlierText ? (await readOutlook(company, earlierText).catch(() => null)) ?? [] : [];
      result = await readConcall({ company, text, kind, at: filing.filed_at, url: filing.pdf_url, previous: previous.map(({ confidence: _c, ...p }) => p), previousAt: previous.length ? earlier!.filed_at : undefined }, ask);
      if (result && result.headline.length) break;
    }
    if (result?.headline.length) { done[symbol] = result; ok++; save(); } else none++;
    if ((ok + none) % 20 === 0 || only.size) console.log(`${ok + none} done: ${ok} summarised, ${none} without a usable filing${only.size ? ` (${symbol})` : ""}`);
  }
}));
publish();
console.log(`finished: ${ok} summarised, ${none} without a usable filing; ${Object.keys(done).length} companies in ${OUT}`);
process.exit(0);
