import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runLLM } from "@/lib/ai/chat";
import { ASK_PROMPT, interpret, withWords, type Asked } from "@/lib/ask-scan";
import { checkAndIncrement, clientIp } from "@/lib/doctor/rate-limit";
import { redis } from "@/lib/redis";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const bodySchema = z.object({ q: z.string().trim().min(3).max(300) });
const DAILY_LIMIT = 40;

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Type what you are looking for, in up to 300 characters." }, { status: 400 });
  const q = body.data.q.toLowerCase().replace(/\s+/g, " ");

  const key = `screener-ask:v5:${createHash("sha1").update(q).digest("hex")}`;
  const cached = await redis.get<Asked>(key).catch(() => null);
  if (cached) return NextResponse.json({ data: withWords(cached) });

  const { ok } = await checkAndIncrement({ key: `ask:${clientIp(req)}`, limit: DAILY_LIMIT }).catch(() => ({ ok: true }));
  if (!ok) return NextResponse.json({ error: "That is the limit for typed searches today. The filters below still work." }, { status: 429 });

  const raw = await runLLM("parse", [
    { role: "system", content: ASK_PROMPT },
    { role: "user", content: JSON.stringify({ request: body.data.q }) },
  ], { maxTokens: 1200, temperature: 0 });
  const result = interpret(q, raw);
  if (!result) return NextResponse.json({ error: "Typed search is not answering right now. The filters below still work." }, { status: 502 });
  if (!raw) return NextResponse.json({ data: withWords(result) }); // A partial answer is not worth keeping.

  await redis.set(key, result, { ex: 7 * 86_400 }).catch(() => {});
  return NextResponse.json({ data: withWords(result) });
}
