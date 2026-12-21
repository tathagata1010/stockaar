import { z } from "zod";
import { redis } from "../redis";
import { runLLM } from "../ai/chat";
import { sebiStrip } from "../sebi";
import type { Filing } from "../filings";

const EvalSchema = z.object({
  score: z.number().int().min(0).max(10),
  summary: z.string().max(300),
});

export type FilingEvaluation = { score: number; summary: string };

const TTL_SEC = 60 * 60 * 24 * 7; // filing content is immutable once filed
const keyFor = (id: string) => `filing-eval:${id}`;

function templatedFallback(f: Filing): string {
  const name = f.companyName || f.symbol;
  const text = f.body || f.subject;
  const trimmed = text.length > 180 ? text.slice(0, 177) + "…" : text;
  return `${name}: ${trimmed}`;
}

/**
 * Scores a filing 0-10 for how likely it moves the stock, and produces a
 * one-sentence factual summary — in a single cached LLM call per filing id.
 * Returns null when the LLM is unavailable/unparseable: callers should treat
 * that as non-material (skip rather than spam), same convention as
 * lib/alerts/materiality.ts for news.
 */
export async function evaluateFiling(filing: Filing): Promise<FilingEvaluation | null> {
  const key = keyFor(filing.id);
  const cached = await redis.get<FilingEvaluation>(key).catch(() => null);
  if (cached) return cached;

  const result = await callLLM(filing);
  if (!result) return null;

  const out: FilingEvaluation = { score: result.score, summary: sebiStrip(result.summary) };
  await redis.set(key, out, { ex: TTL_SEC }).catch(() => {});
  return out;
}

async function callLLM(f: Filing): Promise<FilingEvaluation | null> {
  const raw = await runLLM(
    "fast",
    [
      {
        role: "system",
        content:
          "You are an Indian-equity analyst triaging NSE corporate filings for a retail alert system. For the filing given, return STRICT JSON only " +
          '(no markdown): {"score":<int 0-10>,"summary":"<one factual sentence, max 35 words>"}.\n\n' +
          "SCORE — how likely this filing moves the stock or changes the investment thesis:\n" +
          "8-10 = financial results with numbers, M&A, board-approved fundraise/QIP/buyback/preferential issue, large order win, " +
          "credit rating change, litigation/regulatory action with quantified impact, promoter stake/pledge change, resignation of CEO/MD/CFO, insolvency/delisting.\n" +
          "5-7 = smaller order wins, investor-meet business updates, subsidiary/related-party transactions, leadership changes below CXO.\n" +
          "0-4 = general updates with no new information, ESG ratings, AGM/board-meeting-schedule notices, newspaper publications, " +
          "routine compliance disclosures, book-closure/record-date administrivia.\n\n" +
          "SUMMARY — lead with the company name and the concrete action. CRITICAL: use ONLY facts, amounts, percentages, and dates " +
          "that literally appear in the filing detail given to you. NEVER invent, estimate, or infer a number that isn't explicitly " +
          "present — if the detail has no figures, describe the event itself without adding any invented figures. " +
          "Never speculate, never say 'buy'/'sell'/'recommend', never predict a price.",
      },
      {
        role: "user",
        content: `Company: ${f.companyName || f.symbol} (${f.symbol})\nFiling category: ${f.subject}\nFiling detail (verbatim — the ONLY source of facts you may use): ${f.body || f.subject}\n\nReturn JSON now.`,
      },
    ],
    { maxTokens: 200, temperature: 0.1 },
  );
  if (!raw) return null;

  const clean = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    const parsed = EvalSchema.parse(JSON.parse(clean));
    return { score: parsed.score, summary: parsed.summary };
  } catch {
    // Fall back to a neutral, non-material score with a templated summary so a
    // parse failure never blocks the pipeline — it just won't clear the bar.
    return { score: 0, summary: templatedFallback(f) };
  }
}


