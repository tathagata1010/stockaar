// Run: npx tsx scripts/check-ai.mts
// Calls every configured AI model once and reports which still answer. Uses a few hundred tokens.
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { pickModelChain, modelId, providerCredentials } = await import("../lib/ai/models");

let dead = 0;
const seen = new Set<string>();
for (const role of ["agent", "compose", "brief", "fast", "vision"] as const) {
  for (const cfg of pickModelChain(role)) {
    const id = modelId(cfg);
    if (seen.has(id)) continue;
    seen.add(id);
    const { apiKey, baseURL } = providerCredentials(cfg.provider);
    const res = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({ model: cfg.model, max_tokens: 300, messages: [{ role: "user", content: "Reply with the word ready." }] }),
      signal: AbortSignal.timeout(45_000),
    }).catch((e: Error) => e);
    const ok = res instanceof Response && res.ok;
    if (!ok) dead++;
    console.log(ok ? "ok  " : "DEAD", id, ok ? "" : res instanceof Response ? `${res.status} ${(await res.text()).slice(0, 160)}` : res.message);
  }
}
process.exit(dead ? 1 : 0);
