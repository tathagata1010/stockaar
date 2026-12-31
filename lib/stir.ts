// How restless the market is: how many companies moved sharply on each session, so that
// "227 moved more than 3% today" can be set beside a usual day.
import { unpackNumber, type StockDays } from "./stock-days";

/** A sharp move, in percent. Past `ODD` it is a split or a bonus nobody has adjusted for. */
export const SHARP = 3;
const ODD = 45, C = 3;
export type StirDay = { day: string; up: number; down: number };

/** Sharp rises and falls on each of the last `most` sessions, oldest first. */
export function stirOf(file: StockDays, most = 60): StirDay[] {
  const from = Math.max(1, file.days.length - most), out = file.days.slice(from).map((day) => ({ day, up: 0, down: 0 }));
  for (const { c } of Object.values(file.rows)) {
    let was = unpackNumber(c.slice((from - 1) * C, from * C), C);
    for (let i = from; i < file.days.length; i++) {
      const now = unpackNumber(c.slice(i * C, (i + 1) * C), C);
      if (now !== null && was !== null) { const by = (now / was - 1) * 100; if (by > SHARP && by <= ODD) out[i - from].up++; else if (by < -SHARP && by >= -ODD) out[i - from].down++; }
      if (now !== null) was = now;
    }
  }
  return out;
}

/** The days as they are drawn: today's own count stands last, in place of the file's or after it. */
export function withToday(days: StirDay[], today: { up: number; down: number }, sameDay: boolean): StirDay[] {
  const past = sameDay ? days.slice(0, -1) : days.slice(1);
  return [...past, { day: sameDay ? days.at(-1)!.day : "", ...today }];
}
/** Do these prices belong to the last session in the file? Settled by most of the companies, not by the clock. */
export function sameSession(file: StockDays, prices: { s: string; last: number; before: number }[]): boolean {
  const n = file.days.length - 1;
  let yes = 0, no = 0;
  for (const p of prices) {
    const close = file.rows[p.s] ? unpackNumber(file.rows[p.s].c.slice(n * C, (n + 1) * C), C) : null;
    if (close === null || p.last === p.before) continue;
    if (Math.abs(p.last - close) < Math.abs(p.before - close)) yes++; else no++;
  }
  return yes >= no;
}

export type Stir = { days: StirDay[]; now: number; usual: number; /** Days, of those before, with more sharp moves than today. */ more: number; says: string };
export function readStir(days: StirDay[]): Stir | null {
  if (days.length < 21) return null;
  const all = (d: StirDay) => d.up + d.down, today = days.at(-1)!, now = all(today), past = days.slice(0, -1), sorted = past.map(all).sort((a, b) => a - b), usual = sorted[sorted.length >> 1], more = past.filter((d) => all(d) > now).length;
  const side = today.down > today.up * 1.5 ? ", mostly down" : today.up > today.down * 1.5 ? ", mostly up" : "";
  const feel = now > usual * 1.25 ? "A restless day" : now < usual * 0.8 ? "A calm day" : "An ordinary day";
  const rank = now > usual * 1.25 ? (more === 0 ? ` No other of the past ${past.length} was as restless.` : ` Only ${more} of the past ${past.length} ${more === 1 ? "was" : "were"} more so.`) : "";
  return { days, now, usual, more, says: `${feel}: ${now} companies moved more than ${SHARP}%${side}. Usually it is ${usual}.${more <= past.length / 5 ? rank : ""}` };
}
