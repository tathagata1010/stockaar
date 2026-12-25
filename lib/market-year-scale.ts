// The scale of the market's year (lib/market-year.ts), shared with the picture that draws it.
const EDGE = { lo: -60, hi: 100 };
/** The scale bends: near zero, where most companies are, a percent takes more room than far from it. */
export const bend = (pct: number) => Math.sign(pct) * Math.sqrt(Math.abs(Math.max(EDGE.lo, Math.min(EDGE.hi, pct))));
const LO = bend(EDGE.lo), HI = bend(EDGE.hi);
export const LEVELS = 61;
/** 0 at "down 60% or more", 1 at "doubled or more". */
export const along = (pct: number) => (bend(pct) - LO) / (HI - LO);
const LETTERS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const write = (pct: number) => LETTERS[Math.round(along(pct) * (LEVELS - 1))];
export const levelOf = (letter: string) => LETTERS.indexOf(letter);
/** The level where "no change" sits. Above it is up. */
export const SAME = along(0) * (LEVELS - 1);

