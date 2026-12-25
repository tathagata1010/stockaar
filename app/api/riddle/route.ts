import { NextResponse } from "next/server";
import { indianDay, isRiddleDay } from "@/lib/riddle";
import { checkGuess, getAnswer, getRiddle } from "@/lib/riddle-data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** The day's clues; with `g`, how a guess compares; with `end`, the answer. All the same for everyone, so the CDN answers most of them. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, day = q.get("d") ?? indianDay(), guess = q.get("g"), end = q.get("end") === "1";
  if (!isRiddleDay(day)) return NextResponse.json({ error: "There is no riddle for that day" }, { status: 400 });
  const data = await (end ? getAnswer(day) : guess ? checkGuess(day, guess.toUpperCase()) : getRiddle(day)).catch(() => null);
  if (!data) return NextResponse.json({ error: guess ? "That company is not one of the hundred" : "The clues are not ready. Try again in a minute." }, { status: guess ? 400 : 503 });
  // Clues with a slow source behind them are asked for again soon.
  const whole = !("clues" in data) || data.clues.length >= 5;
  return NextResponse.json({ data }, { headers: { "Cache-Control": `public, max-age=300, s-maxage=${whole ? 21_600 : 60}, stale-while-revalidate=${whole ? 86_400 : 300}` } });
}
