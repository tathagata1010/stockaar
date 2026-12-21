// Task-based model registry.
//
// Each AI feature in the app has a shape:
//   - "agent"   — tool-calling reasoning (research agent)
//   - "compose" — long-form synthesis (deep-mode final pass, briefs)
//   - "brief"   — one-shot summaries (AI Brief for a stock)
//   - "fast"    — batch JSON scoring (materiality gate, quick extract)
//   - "extract" — background reading of long filings; never uses the Groq quota visitors depend on
//   - "parse"   — a sentence into screener filters; short, and spread over several free allowances
//   - "vision"  — multimodal (portfolio-doctor screenshot OCR)
//
// Each role has an ordered list. Callers use the first entry whose provider has
// an API key and move down it when a call fails.

export type AITaskRole = "agent" | "compose" | "brief" | "fast" | "extract" | "parse" | "vision";

export type Provider = "groq" | "nvidia";

export type ModelConfig = {
  provider: Provider;
  model: string;
  temperature: number;
  maxTokens: number;
  /** Extra fields for the provider, such as switching off "thinking" where a plain answer is enough. */
  extra?: Record<string, unknown>;
};

export const GROQ_BASE_URL = process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1";
export const NVIDIA_BASE_URL = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

// Providers retire models every few months. When one goes, calls fall through to
// the next entry, so keep at least two providers per role. `npx tsx
// scripts/check-ai.mts` calls every entry and says which still answer.
// Checked 20 December 2026.
const GPT_OSS = "openai/gpt-oss-120b";
const QWEN_GROQ = "qwen/qwen3.8-27b"; // also reads images
const QWEN_NVIDIA = "qwen/qwen4-35b-a3b";

const NO_THINKING = { chat_template_kwargs: { enable_thinking: false } };

const REGISTRY: Record<AITaskRole, ModelConfig[]> = {
  agent: [
    { provider: "groq", model: process.env.AGENT_MODEL_GROQ || GPT_OSS, temperature: 0.2, maxTokens: 2500 },
    { provider: "groq", model: QWEN_GROQ, temperature: 0.2, maxTokens: 2500 },
    { provider: "nvidia", model: process.env.AGENT_MODEL || QWEN_NVIDIA, temperature: 0.2, maxTokens: 2000 },
  ],
  compose: [
    { provider: "groq", model: process.env.COMPOSE_MODEL_GROQ || GPT_OSS, temperature: 0.3, maxTokens: 4000 },
    { provider: "groq", model: QWEN_GROQ, temperature: 0.3, maxTokens: 4000 },
    { provider: "nvidia", model: QWEN_NVIDIA, temperature: 0.3, maxTokens: 3000 },
  ],
  brief: [
    { provider: "groq", model: GPT_OSS, temperature: 0.3, maxTokens: 2000 },
    { provider: "groq", model: QWEN_GROQ, temperature: 0.3, maxTokens: 2000 },
    { provider: "nvidia", model: QWEN_NVIDIA, temperature: 0.3, maxTokens: 2000 },
  ],
  fast: [
    { provider: "groq", model: "openai/gpt-oss-20b", temperature: 0.1, maxTokens: 1500 },
    { provider: "nvidia", model: QWEN_NVIDIA, temperature: 0.1, maxTokens: 1500 },
  ],
  extract: [
    { provider: "nvidia", model: QWEN_NVIDIA, temperature: 0, maxTokens: 900, extra: NO_THINKING },
    { provider: "nvidia", model: "nvidia/nemotron-3.5-lightning-30b-a3b", temperature: 0, maxTokens: 900, extra: NO_THINKING },
  ],
  parse: [
    { provider: "groq", model: "openai/gpt-oss-20b", temperature: 0, maxTokens: 1200 },
    { provider: "groq", model: QWEN_GROQ, temperature: 0, maxTokens: 1200 },
    { provider: "groq", model: GPT_OSS, temperature: 0, maxTokens: 1200 },
    { provider: "nvidia", model: "nvidia/nemotron-3.5-lightning-30b-a3b", temperature: 0, maxTokens: 600, extra: NO_THINKING },
  ],
  vision: [
    { provider: "groq", model: QWEN_GROQ, temperature: 0.1, maxTokens: 4000 },
    { provider: "nvidia", model: process.env.NVIDIA_VISION_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b", temperature: 0.1, maxTokens: 4000 },
  ],
};

function hasKey(provider: Provider): boolean {
  if (provider === "groq") return !!process.env.GROQ_API_KEY;
  return !!process.env.NVIDIA_API_KEY;
}

export function pickModel(role: AITaskRole): ModelConfig {
  for (const cfg of REGISTRY[role]) {
    if (hasKey(cfg.provider)) return cfg;
  }
  throw new Error(`No AI provider configured for role "${role}" — set GROQ_API_KEY or NVIDIA_API_KEY.`);
}

// Ordered chain of usable models for a role. Only entries with an API key
// are returned. Callers walk this list on 429/5xx to fall back to the next
// provider. Used by lib/ai/chat.ts runLLM and lib/agent/llm.ts pickAgentModel.
export function pickModelChain(role: AITaskRole): ModelConfig[] {
  return REGISTRY[role].filter((cfg) => hasKey(cfg.provider));
}

export function modelId(cfg: ModelConfig): string {
  return `${cfg.provider}:${cfg.model}`;
}

export function providerCredentials(provider: Provider): { apiKey: string; baseURL: string } {
  if (provider === "groq") {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("GROQ_API_KEY not set");
    return { apiKey, baseURL: GROQ_BASE_URL };
  }
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) throw new Error("NVIDIA_API_KEY not set");
  return { apiKey, baseURL: NVIDIA_BASE_URL };
}
