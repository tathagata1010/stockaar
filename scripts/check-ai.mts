// Run: npm run check:ai
// Asks every configured model for a real stock summary with its real settings, and
// says which answer in full. A model can be "up" and still useless: cut off by its own
// thinking, or too slow for a page, so both count as failures here.
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { REGISTRY_FOR_CHECKS, modelId, providerCredentials } = await import("../lib/ai/models");

const LIMIT_MS = 20_000;
/** What callers really ask for: summaries 700 to 1,100 tokens, the rest their configured budget. */
const budgetFor = (role: string, cfg: { maxTokens: number; minTokens?: number }) => Math.max(role === "brief" || role === "story" ? 700 : cfg.maxTokens, cfg.minTokens ?? 0);
/** Transcripts are read in the background, so a slow answer there is fine. */
const PATIENT = new Set(["extract"]);
const system = "You are a senior Indian-equity analyst writing briefs for retail investors. Reply with strict JSON only, no markdown fences.";
const user = `Company: Va Tech Wabag (WABAG). Price ₹1,843, 52-week range ₹1,033 to ₹2,319, P/E 27.4, ROE 16.3%, debt to equity 7%, revenue growth 19.9%, earnings growth 23%.
News: record ₹20,207 Cr order book; net cash above ₹1,000 Cr; Middle East projects delayed; entered Kuwait with a $400M project.
Return JSON: {"summary": string (3 sentences), "bullPoints": [3 strings], "bearPoints": [3 strings], "takeaway": string, "riskLevel": "Low"|"Medium"|"High", "investorFit": {"value":0-100,"growth":0-100,"dividend":0-100,"momentum":0-100}, "catalysts": [3 strings]}`;

let failedFirst = 0;
let warnings = 0;
const seen = new Map<string, string>();
for (const [role, chain] of Object.entries(REGISTRY_FOR_CHECKS())) {
  for (const [i, cfg] of chain.entries()) {
    const id = `${modelId(cfg)} ${JSON.stringify(cfg.extra ?? {})} ${budgetFor(role, cfg)} ${PATIENT.has(role)}`;
    if (seen.has(id)) { console.log(`${seen.get(id)}  ${role}`); continue; }
    const { apiKey, baseURL } = providerCredentials(cfg.provider);
    const vision = role === "vision";
    const t = performance.now();
    const res = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: cfg.model, temperature: cfg.temperature, ...cfg.extra,
        max_tokens: vision ? 300 : budgetFor(role, cfg),
        messages: vision ? [{ role: "user", content: "Reply with the word ready." }] : [{ role: "system", content: system }, { role: "user", content: user }],
      }),
      signal: AbortSignal.timeout(LIMIT_MS + 25_000),
    }).catch((e: Error) => e);
    const ms = Math.round(performance.now() - t);
    let verdict = "";
    let busy = false;
    if (!(res instanceof Response)) verdict = `no answer (${res.name})`;
    // A 429 means the free tier's per-minute allowance is used up (often by this
    // check itself), not that the model is broken. Its message is left out: it
    // names the account.
    else if (res.status === 429) { busy = true; verdict = `busy for ${res.headers.get("retry-after") ?? "?"}s (per-minute limit), not broken`; }
    else if (!res.ok) verdict = `${res.status} ${(await res.text()).slice(0, 120)}`;
    else {
      const body = (await res.json()) as { choices?: { finish_reason?: string; message?: { content?: string } }[] };
      const text = body.choices?.[0]?.message?.content?.trim() ?? "";
      let readable = vision ? /ready/i.test(text) : false;
      if (!vision) { try { JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? ""); readable = true; } catch { /* not readable */ } }
      verdict = body.choices?.[0]?.finish_reason === "length" ? "cut off before the end" : !readable ? "answer could not be read" : ms > LIMIT_MS && !PATIENT.has(role) ? "too slow for a page" : "";
    }
    const line = `${!verdict ? "ok  " : busy ? "busy" : i === 0 ? "FAIL" : "warn"} ${modelId(cfg).padEnd(52)} ${String(ms).padStart(6)}ms ${verdict}`;
    seen.set(id, line);
    console.log(`${line}  ${role}${i === 0 ? " (first choice)" : ""}`);
    if (busy) seen.delete(id);
    else if (verdict && i === 0) failedFirst++;
    else if (verdict) warnings++;
  }
}
console.log(failedFirst ? `${failedFirst} role(s) lost their first choice` : `every role's first choice answers in full, in time${warnings ? `; ${warnings} backup(s) did not, so they would only add delay if reached` : ""}`);
process.exit(failedFirst ? 1 : 0);
