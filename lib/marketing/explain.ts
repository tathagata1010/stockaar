// The only places the marketing engine asks a model anything: one short company
// explainer a day, and one rewrite of the week's changes. Each answer is checked:
// a figure that is not in the facts, advice words or a long answer and it is thrown
// away, and the post falls back to its template. Never called per page view.
import { runLLM } from "@/lib/ai/chat";
import { isClean } from "./text";

const RULES = "Use only the facts given. Plain English, short sentences, no jargon, no markdown, no lists, no emoji. Never give advice: do not say buy, sell, hold, accumulate, target, recommend, or what the share price may do.";

/** Every figure in a piece of text, written without thousands separators. */
export const figures = (text: string) => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.0+$/, ""));

/** True when the answer only uses figures found in the facts. */
export function figuresFrom(answer: string, facts: string): boolean {
  const known = new Set(figures(facts));
  return figures(answer).every((n) => known.has(n));
}

function cleanAnswer(raw: string | null): string {
  return (raw ?? "").replace(/```[a-z]*|```/g, "").replace(/^["'\s]+|["'\s]+$/g, "").replace(/\s+/g, " ").trim();
}

export type Asked = { text: string | null; called: boolean; why?: string };

/** Two sentences on what a company does and why people may be looking at it. */
export async function explainStock(facts: string[], opts: { ai?: boolean } = {}): Promise<Asked> {
  if (opts.ai === false) return { text: null, called: false, why: "model calls turned off" };
  const factText = facts.join("\n");
  const raw = await runLLM("fast", [
    { role: "system", content: `You write for people in India who bought their first shares recently. ${RULES}` },
    { role: "user", content: `Facts:\n${factText}\n\nWrite two sentences, at most 55 words in all: what the company does, then why people may be looking at it today. Reply with the two sentences only.` },
  ], { maxTokens: 700, temperature: 0.2 }).catch(() => null);
  const text = cleanAnswer(raw);
  if (!text) return { text: null, called: true, why: "no answer" };
  if (text.length > 420) return { text: null, called: true, why: "answer too long" };
  if (!isClean(text)) return { text: null, called: true, why: "answer used advice words" };
  if (!figuresFrom(text, factText)) return { text: null, called: true, why: "answer used a figure not in the facts" };
  return { text, called: true };
}

/** Turns commit subjects into lines a visitor would understand. Falls back to the cleaned subjects. */
export async function rewriteChanges(changes: string[], opts: { ai?: boolean } = {}): Promise<{ lines: string[]; called: boolean }> {
  const fallback = changes.slice(0, 5);
  if (opts.ai === false || !changes.length) return { lines: fallback, called: false };
  const input = changes.slice(0, 15).join("\n");
  const raw = await runLLM("fast", [
    { role: "system", content: `You write release notes for a free Indian stock research website, for its visitors, not its developers. ${RULES} Never mention code, files, tests, refactors or fixes nobody would notice.` },
    { role: "user", content: `This week's changes, as the developer wrote them:\n${input}\n\nPick at most five that a visitor would notice and rewrite each as one line under 20 words, starting with what they can now do or see. Reply with JSON only: {"lines": ["..."]}` },
  ], { maxTokens: 900, temperature: 0.2 }).catch(() => null);
  try {
    const json = JSON.parse(cleanAnswer(raw).replace(/^[^{]*/, "").replace(/[^}]*$/, "")) as { lines?: unknown };
    const lines = Array.isArray(json.lines) ? json.lines.filter((l): l is string => typeof l === "string").map((l) => l.trim()) : [];
    const good = lines.filter((l) => l.length > 8 && l.length <= 160 && isClean(l) && figuresFrom(l, input)).slice(0, 5);
    return { lines: good.length ? good : fallback, called: true };
  } catch {
    return { lines: fallback, called: true };
  }
}
