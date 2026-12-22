// OpenAI-compatible chat helper that walks the pickModelChain fallback list.
// On 5xx, or a 429 with no wait given, it retries with backoff (500 → 1500 ms,
// 3 attempts per model). A 429 that names a wait longer than 2 s (Groq's free
// tier allows 8,000 tokens a minute, about four summaries) moves straight to the
// next model and skips this one for that long. A timeout moves on at once.
// Every fallback is telemetered.

import { isOpen, trip } from "@/lib/ai/circuit-breaker";
import {
  modelId,
  pickModelChain,
  providerCredentials,
  type AITaskRole,
  type ModelConfig,
} from "@/lib/ai/models";
import { logFallback } from "@/lib/telemetry/log";

type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export type LLMMessage = { role: "system" | "user" | "assistant"; content: string | ContentPart[] };

/** Wraps raw base64 as a data URL, reading the format from its first bytes. */
export function imagePart(base64: string): ContentPart {
  const type = base64.startsWith("iVBOR") ? "png" : base64.startsWith("UklGR") ? "webp" : "jpeg";
  return { type: "image_url", image_url: { url: `data:image/${type};base64,${base64}` } };
}

const REQUEST_TIMEOUT_MS = 25_000;
const MAX_ATTEMPTS = 3;
const BACKOFF_MS = [500, 1500, 4500];

type AttemptOutcome =
  | { ok: true; text: string | null }
  | { ok: false; reason: "429" | "5xx" | "timeout" | "other"; retryable: boolean; retryAfterSec?: number };

async function callOnce(
  cfg: ModelConfig,
  messages: LLMMessage[],
  opts: { maxTokens?: number; temperature?: number },
): Promise<AttemptOutcome> {
  const { apiKey, baseURL } = providerCredentials(cfg.provider);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        max_tokens: Math.max(opts.maxTokens ?? cfg.maxTokens, cfg.minTokens ?? 0),
        temperature: opts.temperature ?? cfg.temperature,
        top_p: 0.9,
        stream: false,
        ...cfg.extra,
      }),
      signal: ctrl.signal,
    });
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after"));
      const retryAfterSec = Number.isFinite(wait) && wait > 0 ? Math.ceil(wait) : undefined;
      console.warn(`[llm/${cfg.provider}] ${cfg.model} is rate limited${retryAfterSec ? `, free again in ${retryAfterSec}s` : ""}`);
      return { ok: false, reason: "429", retryable: !retryAfterSec || retryAfterSec <= 2, retryAfterSec };
    }
    if (res.status >= 500) return { ok: false, reason: "5xx", retryable: true };
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.warn(`[llm/${cfg.provider}] ${res.status} ${body.slice(0, 200)}`);
      return { ok: false, reason: "other", retryable: false };
    }
    const json = await res.json();
    const msg = json.choices?.[0]?.message ?? {};
    // Groq reasoning models (gpt-oss-*) return the answer under `reasoning_content`
    // and leave `content` empty. Fall back to reasoning_content when content is blank.
    const raw: string = (msg.content ?? "") || (msg.reasoning_content ?? "") || "";
    const text = raw.trim();
    // Treat empty completion as a non-retryable "other" failure so the chain
    // advances to the next model instead of returning "" to the caller (which
    // then trips `if (!text) return null` in getAIBrief).
    if (!text) {
      console.warn(`[llm/${cfg.provider}] empty completion for ${cfg.model}`);
      return { ok: false, reason: "other", retryable: false };
    }
    return { ok: true, text };
  } catch (e) {
    const aborted = (e as { name?: string })?.name === "AbortError";
    console.warn(`[llm/${cfg.provider}] error`, e);
    // A model that took 25 seconds once will likely take them again: move on to the next one
    // instead of making someone wait a minute or more for retries.
    return { ok: false, reason: aborted ? "timeout" : "other", retryable: false };
  } finally {
    clearTimeout(t);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function runLLM(
  role: AITaskRole,
  messages: LLMMessage[],
  opts: { maxTokens?: number; temperature?: number } = {},
): Promise<string | null> {
  const chain = pickModelChain(role);
  if (chain.length === 0) return null;

  let lastFrom: string | null = null;

  for (let i = 0; i < chain.length; i++) {
    const cfg = chain[i]!;
    const id = modelId(cfg);

    if (await isOpen(id)) {
      if (lastFrom && lastFrom !== id) logFallback(lastFrom, id, "cb_open", 0);
      lastFrom = id;
      continue;
    }

    let lastReason: "429" | "5xx" | "timeout" | "other" = "other";
    let attempts = 0;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      attempts++;
      const out = await callOnce(cfg, messages, opts);
      if (out.ok) {
        if (lastFrom && lastFrom !== id) logFallback(lastFrom, id, lastReason as "429" | "5xx" | "timeout", attempt);
        return out.text;
      }
      lastReason = out.reason;
      if (!out.retryable) {
        // Retrying sooner than the provider said only earns another 429.
        if (out.reason === "429" && out.retryAfterSec) await trip(id, out.retryAfterSec);
        break;
      }
      if (attempt < MAX_ATTEMPTS - 1) await sleep(BACKOFF_MS[attempt]!);
    }

    if (lastReason === "429" && attempts >= MAX_ATTEMPTS) {
      await trip(id);
    }

    const next = chain[i + 1];
    if (next) {
      logFallback(id, modelId(next), lastReason === "other" ? "5xx" : lastReason, attempts);
    }
    lastFrom = id;
  }

  return null;
}
