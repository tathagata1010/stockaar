import industries from "./industries.json";
import { membersOf } from "./index-members";
import { NSE_SYMBOLS } from "./nse-symbols";
import { answerOn, cluesOf, compare, numberOf, type Answer, type Guess, type Known, type Riddle } from "./riddle";
import { getScanData } from "./scan-data";
import { getStory } from "./story-data";
import { getIndexFile } from "./market-days";
import { indicesOf } from "./index-members";

/** "Other" is no hint, so a company there goes by its industry. */
const sectorOf = (s: string, sec: string) => (sec === "Other" ? (industries as Record<string, { broad: string }>)[s]?.broad ?? sec : sec);
const covered = new Set(NSE_SYMBOLS.map((s) => s.symbol));
const POOL = membersOf("nifty-100").filter((s) => covered.has(s));

/** The hundred companies a guess is chosen from, with what each is compared on. */
export async function getPool(): Promise<Known[]> {
  const rows = (await getScanData())?.results.rows;
  return rows ? POOL.flatMap((s) => { const r = rows[s]; return r?.mc && r.r1y !== null ? [{ s, n: r.n, sec: sectorOf(s, r.sec), mc: Number(r.mc.toPrecision(4)), y: Math.round(r.r1y * 10) / 10 }] : []; }) : [];
}
/** The day's company. One without the figures to be a fair riddle gives way to the next in line. */
async function pick(day: string) {
  const pool = await getPool();
  if (pool.length < 50) return null;
  const s = answerOn(day, POOL);
  return { pool, who: pool.find((p) => p.s === s) ?? pool[numberOf(day) % pool.length] };
}
export async function getRiddle(day: string): Promise<Riddle | null> {
  const p = await pick(day);
  if (!p) return null;
  const [story, index, scan] = await Promise.all([getStory(p.who.s), getIndexFile(), getScanData()]);
  // Its place counts every one with a known size, also those left out of the game for want of a year of prices.
  const sizes = POOL.flatMap((s) => scan?.results.rows[s]?.mc ?? []), own = scan?.results.rows[p.who.s]?.mc ?? 0;
  // Indices named after the sector would say it twice.
  const homes = indicesOf(p.who.s, index).filter((h) => h.group === "Themes").map((h) => h.name);
  return { day, no: numberOf(day), clues: cluesOf(story?.scenes ?? [], { name: p.who.n, sector: p.who.sec, rank: sizes.filter((m) => m > own).length + 1, of: sizes.length, homes }) };
}
export async function checkGuess(day: string, symbol: string): Promise<Guess | null> {
  const p = await pick(day), g = p?.pool.find((x) => x.s === symbol);
  return p && g ? { s: g.s, n: g.n, sec: g.sec, right: g.s === p.who.s, ...compare(p.who, g) } : null;
}
export async function getAnswer(day: string): Promise<Answer | null> {
  const p = await pick(day);
  return p && { s: p.who.s, n: p.who.n, sec: p.who.sec };
}
