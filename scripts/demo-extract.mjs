// Real Maverick call against a realistic concall snippet.
// Output is consumed by render-terminal.mjs to produce a PowerShell-styled PNG.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// Load .env.local manually (no dotenv dep).
const envPath = path.join(ROOT, ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const NVIDIA_API_KEY = process.env.NVIDIA_API_KEY;
const NVIDIA_MODEL = process.env.NVIDIA_MODEL || "meta/llama-4-maverick-17b-128e-instruct";
const ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";

if (!NVIDIA_API_KEY) {
  console.error("NVIDIA_API_KEY not set.");
  process.exit(1);
}

const HEADLINE = "Hexaware Q3 FY26 Earnings Call — Management Commentary";

const BODY = `Thank you all for joining. Let me walk through the quarter and our outlook.

Revenue for the quarter came in at Rs. 3,420 Cr, up 12.5% year-over-year, with growth led by our BFSI and Healthcare verticals. Operating margin was 17.8%, in line with internal targets.

Looking ahead to FY26, we expect EBITDA margin to expand by 150 to 200 basis points, supported by operating leverage as recent acquisitions integrate and from the wind-down of one-time transition costs. We are guiding to revenue growth of 13 to 15 percent in constant currency for the full year.

On capacity, the Board has approved Rs. 850 Cr of capex over the next 18 months for a new delivery center in Hyderabad. This facility is scheduled to become operational by Q2 FY27 and will add approximately 4,000 seats, taking our total India seating capacity to over 32,000.

On new business, we are pleased to confirm that we secured a multi-year deal with a top-five European bank, with total contract value of USD 120 million, to be recognized over five years starting Q1 FY26. This is our largest single contract in BFSI to date.

We continue to see strong demand from clients investing in AI-led modernization and expect this to be a meaningful tailwind over the medium term.`;

const SYSTEM = `You extract MANAGEMENT-driven forward-looking signals from Indian listed companies' filings.
Output strict JSON: { "signals": [ { "metric": "...", "direction": "...", "value_text": "...", "timeframe": "...", "quote": "...", "confidence": 0.0 } ] }
metric: revenue | ebitda | margin | volume | capex | orders | other.
direction: up | down | flat | mixed.
"quote" MUST be verbatim from source. No prose, no markdown fences.`;

const payload = {
  model: NVIDIA_MODEL,
  messages: [
    { role: "system", content: SYSTEM },
    { role: "user", content: `Headline:\n${HEADLINE}\n\nBody:\n${BODY}\n\nExtract guidance signals as JSON.` },
  ],
  max_tokens: 4000,
  temperature: 0.1,
  top_p: 0.9,
  stream: false,
};

const t0 = Date.now();
const res = await fetch(ENDPOINT, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${NVIDIA_API_KEY}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  body: JSON.stringify(payload),
});
const elapsedMs = Date.now() - t0;

if (!res.ok) {
  console.error(`HTTP ${res.status}:`, (await res.text()).slice(0, 400));
  process.exit(1);
}

const json = await res.json();
const raw = json.choices?.[0]?.message?.content ?? "";
const usage = json.usage ?? {};

// Strip ```json fences if any
const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
let parsed;
try {
  parsed = JSON.parse(cleaned.slice(cleaned.indexOf("{"), cleaned.lastIndexOf("}") + 1));
} catch (e) {
  console.error("Could not parse JSON:", e.message, "\nRaw:", raw.slice(0, 400));
  process.exit(1);
}

const out = {
  headline: HEADLINE,
  model: NVIDIA_MODEL,
  endpoint: ENDPOINT,
  elapsedMs,
  promptTokens: usage.prompt_tokens ?? null,
  completionTokens: usage.completion_tokens ?? null,
  totalTokens: usage.total_tokens ?? null,
  signals: parsed.signals ?? [],
};

const outPath = path.join(ROOT, "shots", "guidance-demo.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
console.log(`✓ ${out.signals.length} signals · ${elapsedMs}ms · ${usage.total_tokens} tokens`);
console.log(`  saved → ${outPath}`);
