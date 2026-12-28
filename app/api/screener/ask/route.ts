import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runLLM } from "@/lib/ai/chat";
import { ASK_PROMPT, companyNamed, interpret, withWords, type Asked } from "@/lib/ask-scan";
import { checkAndIncrement, clientIp } from "@/lib/doctor/rate-limit";
import { getInstFlows } from "@/lib/inst-flows";
import { redis } from "@/lib/redis";
import { getScanData } from "@/lib/scan-data";
import { styleNamed } from "@/lib/scans";
import { screen } from "@/lib/screen";
import { getTechnicals } from "@/lib/technical-universe";
import { getUniverse } from "@/lib/universe";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const bodySchema = z.object({ q: z.string().trim().min(2).max(300), /** Also send the symbols that pass. */ hits: z.boolean().optional() });
const DAILY_LIMIT = 40;

async function answer(a: Asked, hits?: boolean) {
  const data = withWords(a);
  if (!hits || !Object.keys(a.params).length) return NextResponse.json({ data });
  const [universe, snap, flows] = await Promise.all([getUniverse(), getTechnicals(), getInstFlows().catch(() => null)]);
  return NextResponse.json({ data: { ...data, hits: screen(universe, snap?.rows ?? null, flows?.bySymbol ?? null, a.params).map((r) => r.entry.symbol) } });
}

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Type what you are looking for, in up to 300 characters." }, { status: 400 });
  const q = body.data.q.toLowerCase().replace(/\s+/g, " ");
  const stock = companyNamed(q);
  if (stock) return NextResponse.json({ data: { params: {}, rules: [], missing: [], stock } });
  const scan = styleNamed(q);
  if (scan) {
    const hits = body.data.hits ? (await getScanData())?.results.byScan[scan.id] : undefined;
    return NextResponse.json({ data: { params: {}, rules: [scan.name], missing: [], scan, hits } });
  }

  const key = `screener-ask:v5:${createHash("sha1").update(q).digest("hex")}`;
  const cached = await redis.get<Asked>(key).catch(() => null);
  if (cached) return answer(cached, body.data.hits);

  const { ok } = await checkAndIncrement({ key: `ask:${clientIp(req)}`, limit: DAILY_LIMIT }).catch(() => ({ ok: true }));
  if (!ok) return NextResponse.json({ error: "That is the limit for typed searches today. The filters below still work." }, { status: 429 });

  const raw = await runLLM("parse", [
    { role: "system", content: ASK_PROMPT },
    { role: "user", content: JSON.stringify({ request: body.data.q }) },
  ], { maxTokens: 1200, temperature: 0 });
  const result = interpret(q, raw);
  if (!result) return NextResponse.json({ error: "Typed search is not answering right now. The filters below still work." }, { status: 502 });
  if (!raw) return answer(result, body.data.hits); // A partial answer is not worth keeping.

  await redis.set(key, result, { ex: 7 * 86_400 }).catch(() => {});
  return answer(result, body.data.hits);
}
