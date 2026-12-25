// One company a day to guess, from its own figures. The answer for a day is worked out from the
// date alone, so nothing has to be scheduled or stored, and it is checked on our side so that it
// is not sitting in the page. Six clues, hard ones first.
import type { Scene } from "./story";

export const RIDDLE_FROM = "2026-12-19", TRIES = 6;
export type Riddle = { day: string; no: number; clues: Scene[] };
/** What a company is compared on. Money in rupees, a year's change in percent. */
export type Known = { s: string; n: string; sec: string; mc: number; y: number };
export type Reply = { sameSector: boolean; /** The answer, against the guess. */ size: "bigger" | "smaller" | "close"; year: "better" | "worse" | "close" };
/** One used up to see the next clue has no symbol. */
export type Guess = Reply & { s: string; n: string; sec: string; right: boolean };
export const SKIPPED: Guess = { s: "", n: "Skipped", sec: "", right: false, sameSector: false, size: "bigger", year: "better" };
export type Answer = { s: string; n: string; sec: string };

export const indianDay = (t = Date.now()) => new Date(t + 5.5 * 3_600_000).toISOString().slice(0, 10);
export const numberOf = (day: string) => Math.round((Date.parse(day) - Date.parse(RIDDLE_FROM)) / 86_400_000) + 1;
export const isRiddleDay = (day: string, now = indianDay()) => /^\d{4}-\d\d-\d\d$/.test(day) && day >= RIDDLE_FROM && day <= now && !Number.isNaN(Date.parse(day));

/** A shuffle that comes out the same each time for the same number. */
function shuffled(list: string[], seed: number): string[] {
  const out = [...list].sort();
  let a = (seed + 1) * 0x9e3779b1;
  const next = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; };
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/** Everyone in the pool has a turn before anyone has a second. */
export function answerOn(day: string, pool: string[]): string {
  const i = numberOf(day) - 1;
  return shuffled(pool, Math.floor(i / pool.length))[i % pool.length];
}

export function compare(answer: Known, guess: Known): Reply {
  const times = answer.mc / guess.mc, gap = answer.y - guess.y;
  return { sameSector: answer.sec === guess.sec, size: times > 1.1 ? "bigger" : times < 0.9 ? "smaller" : "close", year: gap > 3 ? "better" : gap < -3 ? "worse" : "close" };
}
/** Who it could still be, after everything the guesses have shown. */
export const stillFit = (pool: Known[], guesses: Guess[]): Known[] => pool.filter((p) => guesses.every((g) => {
  if (!g.s) return true;
  const was = pool.find((x) => x.s === g.s);
  if (!was || p.s === g.s) return false;
  const r = compare(p, was);
  return r.sameSector === g.sameSector && r.size === g.size && r.year === g.year;
}));

const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
/** Its pictures without anything that names it, then its size and its first letter. `homes`: narrow indices it is in. */
export function cluesOf(scenes: Scene[], c: { name: string; sector: string; rank: number; of: number; homes: string[] }): Scene[] {
  const by = (kind: Scene["kind"], skip = 0) => scenes.filter((s) => s.kind === kind)[skip];
  // In the order a story tells them: price, profit, money, owners.
  const [money, owners] = scenes.filter((s) => s.kind === "split").length > 1 ? [by("split"), by("split", 1)] : [undefined, by("split")];
  const words = c.name.replace(/\b(Ltd|Limited)\b\.?/gi, "").trim().split(/\s+/), last = c.homes.length ? ` It is also in ${c.homes.slice(0, 2).join(" and ")}.` : "";
  const rank: Scene = { kind: "rank", of: c.of, at: c.rank, says: `It is the ${c.rank === 1 ? "" : `${ordinal(c.rank)} `}largest of ${c.of === 100 ? "the" : `${c.of} companies in the`} Nifty 100`, note: `Its sector is ${c.sector}.` };
  const letter: Scene = { kind: "letter", char: words[0][0].toUpperCase(), says: `Its name starts with ${words[0][0].toUpperCase()}`, note: `${words.length === 1 ? "One word" : `${words.length} words`}, and the first has ${words[0].replace(/[^a-z0-9]/gi, "").length} letters.${last}` };
  return [money, by("year"), owners, by("stacks"), rank, letter].filter((s): s is Scene => !!s);
}
/** The lines someone sends to a friend. It gives nothing away. */
export function shareText(no: number, guesses: Guess[], url: string): string {
  const won = guesses.some((g) => g.right), line = (g: Guess) => (g.right ? "🟩🟩🟩" : `${g.sameSector ? "🟨" : "⬜"}${g.size === "close" ? "🟨" : "⬜"}${g.year === "close" ? "🟨" : "⬜"}`);
  return `Guess the company, no. ${no}: ${won ? guesses.length : "X"} of ${TRIES}\n${guesses.map(line).join("\n")}\n${url}`;
}

export type Played = Record<string, { g: Guess[]; answer?: Answer }>;
export const isOver = (g: Guess[]) => g.length >= TRIES || g.some((x) => x.right);
/** Days solved in a row, up to today, or up to yesterday while today's is still open. */
export function runOf(played: Played, today: string): number {
  let n = 0;
  for (let t = Date.parse(today); ; t -= 86_400_000) {
    const d = new Date(t).toISOString().slice(0, 10), p = played[d];
    if (p?.g.some((x) => x.right)) n++; else if (d !== today || (p && isOver(p.g))) return n;
    if (d < RIDDLE_FROM) return n;
  }
}
