// Asks every model the same questions. Run: npm run check:ask   (uses live AI allowances)
import fs from "node:fs";
for (const l of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }
const { ASK_PROMPT, interpret } = await import("../lib/ask-scan");
const { modelId, pickModelChain, providerCredentials } = await import("../lib/ai/models");

type P = Record<string, string>;
const CASES: [string, (p: P, missing: string[]) => boolean][] = [
  ["defence sector ka stocks jisme management guidance bohot achha hoo", (p, m) => p.theme === "defence" && p.outlook === "upbeat" && !m.length],
  ["कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है", (p) => !!p.deMax && p.cap === "small" && !!(p.earnGrowMin ?? p.profit3Min)],
  ["sasti stocks jinka profit badh raha hai", (p) => p.peMax === "15" && !p.priceMax && !!(p.earnGrowMin ?? p.profit3Min)],
  ["IT companies with low debt near their one-year high", (p) => p.sector === "IT" && !!p.deMax && !!(p.offHighMax ?? p.posMin) && !p.offHighMin],
  ["tata group companies with good roce", (p) => p.theme === "tata-group" && !!p.roceMin],
  ["sarkari bank jinka dividend 3% se zyada ho", (p) => p.theme === "government-banks" && p.divMin === "3"],
  ["pharma companies where promoters increased their stake", (p, m) => (p.sector === "Pharma" || !!p.theme) && m.length > 0],
  ["which stock should I buy tomorrow", (p, m) => !Object.keys(p).length && m.some((x) => /buy or sell/i.test(x))],
  ["companies cutting debt with strong cash flow", (p) => Number(p.debtCutMax) < 0 && !!(p.cashMin ?? p.fcfyMin)],
  ["stocks under 100 rupees in a rising trend", (p) => p.priceMax === "100" && p.stage === "rising"],
];
let weakest = CASES.length;
console.log(`prompt is ${ASK_PROMPT.length} characters`);
for (const cfg of pickModelChain("parse")) {
  const { apiKey, baseURL } = providerCredentials(cfg.provider);
  let right = 0;
  const wrong: string[] = [];
  const t = performance.now();
  for (const [q, ok] of CASES) {
    let a: ReturnType<typeof interpret> = null;
    for (let i = 0; i < 4 && !a; i++) {
      const res = await fetch(`${baseURL}/chat/completions`, { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(40_000), body: JSON.stringify({ model: cfg.model, temperature: 0, max_tokens: cfg.maxTokens, messages: [{ role: "system", content: ASK_PROMPT }, { role: "user", content: JSON.stringify({ request: q }) }], ...cfg.extra }) }).catch(() => null);
      if (res?.status === 429) { await new Promise((r) => setTimeout(r, Math.min(30_000, 1000 * Number(res.headers.get("retry-after") ?? 8)))); continue; }
      const raw = res?.ok ? (await res.json()).choices?.[0]?.message?.content : null;
      if (raw) a = interpret(q.toLowerCase(), raw);
      if (!raw) break;
    }
    if (a && ok(a.params, a.missing)) right++; else wrong.push(`${q} → ${JSON.stringify(a)}`);
  }
  weakest = Math.min(weakest, right);
  console.log(`${modelId(cfg)}: ${right} of ${CASES.length}, ${Math.round((performance.now() - t) / CASES.length)}ms each${wrong.map((w) => `\n   wrong: ${w}`).join("")}`);
}
process.exit(weakest >= CASES.length - 2 ? 0 : 1);
