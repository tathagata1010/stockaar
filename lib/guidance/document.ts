// A press release or investor presentation in a sentence and three points, in everyday
// words. Like the call summaries, every point cites the lines it came from, and a point
// whose figures are not in those lines is dropped, so nothing is made up.
import { z } from "zod";
import { runLLM, type LLMMessage } from "@/lib/ai/chat";
import { squash } from "./transcripts";

export type DocNote = {
  url: string;
  at: string;
  kind: "Press release" | "Investor presentation";
  /** One sentence: what the document is about and the main thing in it. */
  gist: string;
  points: { text: string; said: number[] }[];
  /** The cited lines, stored once. */
  said: string[];
};

export type Ask = (messages: LLMMessage[], maxTokens: number) => Promise<string | null>;
const defaultAsk: Ask = (messages, maxTokens) => runLLM("extract", messages, { maxTokens, temperature: 0 });

const NOISE = /\b(safe harbou?r|forward[- ]looking statements?|disclaimer|this presentation (has been|is) prepared|registered office|cin\s*[:-]|www\.|e-?mail|tel\s*[:.]|fax|page \d+|thank you|investor relations contact)\b/i;
const RESULT = /\b(revenue|sales|income|profit|pat|ebitda|margin|order|growth|grew|rose|increase|decline|fell|crore|cr\b|%|guidance|capacity|launch|acquisition|dividend|record)\b/i;

/** The lines worth sending: slides and paragraphs with substance, figures first, kept in their order. */
export function documentLines(text: string, limit = 9_000): string[] {
  const pieces = text
    .split(/\r?\n|(?<=[.!?])\s+(?=[A-Z₹])/)
    .map((l) => squash(l).replace(/^[•▪●◦\-–*\d.)\s]+(?=[A-Za-z₹])/, ""))
    .filter((l) => l.length >= 25 && l.length <= 400 && /[a-z]{3}/i.test(l) && !NOISE.test(l));
  const seen = new Set<string>();
  const unique = pieces.filter((l) => (seen.has(l.toLowerCase()) ? false : (seen.add(l.toLowerCase()), true)));
  const scored = unique.map((l, i) => ({ l, i, score: (/\d/.test(l) ? 2 : 0) + (RESULT.test(l) ? 2 : 0) + (l.length > 60 ? 1 : 0) }));
  const picked: typeof scored = [];
  let size = 0;
  for (const c of [...scored].sort((a, b) => b.score - a.score || a.i - b.i)) {
    if (size + c.l.length > limit) continue;
    picked.push(c);
    size += c.l.length;
  }
  return picked.sort((a, b) => a.i - b.i).map((c) => c.l);
}

const PROMPT = `You explain company filings to first-time investors in India.
You get numbered lines from one document. Reply with strict JSON only:
{"gist": string, "gist_n": [line numbers], "points": [{"text": string, "n": [line numbers]}]}
- gist: one plain sentence, at most 25 words: what the document is about and the single most important thing in it.
- points: at most 3, each under 20 words, the facts a shareholder would most want to know.
- Use everyday words: "sales" not "revenue from operations", "profit" not "PAT", "a year earlier" not "YoY".
- Every figure you write must appear in the lines you cite. Cite the lines each sentence comes from.
- No opinions about the share price and no advice.`;

const replySchema = z.object({
  gist: z.string(),
  gist_n: z.array(z.number()).default([]),
  points: z.array(z.object({ text: z.string(), n: z.array(z.number()).default([]) })).default([]),
});

const figures = (t: string) => (t.replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []);
const tidy = (t: string) => squash(t).replace(/\b(?:INR|Rs\.?)\s*(?=\d)/gi, "₹").slice(0, 200);

/** Null when the model did not answer or nothing it said could be checked, so it can be read again later. */
export async function readDocument(input: { company: string; kind: DocNote["kind"]; text: string; at: string; url: string }, ask: Ask = defaultAsk): Promise<DocNote | null> {
  const lines = documentLines(input.text);
  if (lines.length < 3) return null;
  const message = [`Company: ${input.company}`, `Document: ${input.kind}`, "", ...lines.map((l, i) => `${i + 1}. ${l}`)].join("\n");
  const raw = await ask([{ role: "system", content: PROMPT }, { role: "user", content: message }], 900);
  if (!raw) return null;
  let json: unknown = null;
  try { json = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? ""); } catch { return null; }
  const reply = replySchema.safeParse(json);
  return reply.success ? checkDocument(reply.data, lines, input) : null;
}

export function checkDocument(r: z.infer<typeof replySchema>, lines: string[], input: { kind: DocNote["kind"]; at: string; url: string }): DocNote | null {
  const said: string[] = [];
  const keep = (n: number) => { const s = lines[n - 1]; const at = said.indexOf(s); return at >= 0 ? at : said.push(s) - 1; };
  const backed = (text: string, refs: number[]) => {
    const source = refs.map((n) => lines[n - 1] ?? "").join(" ").replace(/(\d),(?=\d)/g, "$1");
    return refs.length > 0 && figures(text).every((f) => source.includes(f));
  };
  const valid = (n: number[]) => [...new Set(n)].filter((i) => i >= 1 && i <= lines.length);
  // The gist may sum up the whole document, so its figures may come from any line sent.
  const gist = tidy(r.gist);
  const gistOk = gist.length >= 20 && backed(gist, lines.map((_, i) => i + 1));
  const points = r.points.flatMap((p) => {
    const text = tidy(p.text);
    const refs = valid(p.n);
    if (text.length < 12 || !backed(text, refs)) return [];
    return [{ text, said: refs.map(keep) }];
  }).slice(0, 3);
  if (!gistOk && !points.length) return null;
  return { url: input.url, at: input.at, kind: input.kind, gist: gistOk ? gist : points[0].text, points: gistOk ? points : points.slice(1), said };
}
