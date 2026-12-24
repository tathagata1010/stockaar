// Shapes traders look for in one to three days of trading. The definitions are the common
// ones with every "long", "small" and "after a fall" given a number, so each scan can say
// exactly what it found and be replayed on the past.

/** One day of trading. */
export type Candle = { o: number; h: number; l: number; c: number };
export type CandleId = "bullish-engulfing" | "hammer" | "morning-star" | "bearish-engulfing" | "shooting-star" | "narrowest-day";

const body = (d: Candle) => Math.abs(d.c - d.o);
const range = (d: Candle) => d.h - d.l;
/** Sessions looked back over for "after a fall" and "after a rise", and how large it must be. */
const RUN = 5, MOVE = 3;

/** The shapes completed on the last day given. Needs at least nine days, oldest first. */
export function candlesAt(days: Candle[]): CandleId[] {
  const n = days.length;
  if (n < 9 || days.slice(-9).some((d) => !(d.o > 0 && d.l > 0 && d.h >= d.l))) return [];
  const [c, b, a] = [days[n - 1], days[n - 2], days[n - 3]];
  /** Percent move over the run-up that ended `back` days ago. */
  const run = (back: number) => (days[n - 1 - back].c / days[n - 1 - back - RUN].c - 1) * 100;
  const out: CandleId[] = [];
  const long = (d: Candle) => body(d) >= d.c * 0.01;
  if (run(1) <= -MOVE && b.c < b.o && c.c > c.o && c.o <= b.c && c.c >= b.o && long(c)) out.push("bullish-engulfing");
  if (run(1) >= MOVE && b.c > b.o && c.c < c.o && c.o >= b.c && c.c <= b.o && long(c)) out.push("bearish-engulfing");
  const wide = range(c) >= c.c * 0.015;
  const below = Math.min(c.o, c.c) - c.l, above = c.h - Math.max(c.o, c.c);
  if (wide && run(1) <= -MOVE && below >= range(c) * 0.6 && above <= range(c) * 0.1) out.push("hammer");
  if (wide && run(1) >= MOVE && above >= range(c) * 0.6 && below <= range(c) * 0.1) out.push("shooting-star");
  if (run(3) <= -MOVE && a.c < a.o && body(a) >= a.c * 0.015 && body(b) <= body(a) / 3 && c.c > c.o && c.c >= (a.o + a.c) / 2) out.push("morning-star");
  if (days.slice(-7, -1).every((d) => range(c) < range(d)) && c.h <= b.h && c.l >= b.l) out.push("narrowest-day");
  return out;
}
