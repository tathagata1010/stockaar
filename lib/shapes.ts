// "Find charts that look like this." The visitor draws a line, and every stock's recent
// prices are compared with it in their own browser: both are cut to the same number of
// points and scaled, and the match is how closely the two lines move together (Pearson
// correlation). The same comparison run over past dates says what followed such shapes.
import { recordOf, type Record_ } from "./index-days";

export type ShapeStock = { s: string; n: string; /** Sector. */ g: string; /** Among the 200 most traded. */ big: boolean; lo: number; hi: number; /** One letter a session, from lowest to highest close. */ c: string };
export type ShapePack = { days: string[]; market: { lo: number; hi: number; c: string }; stocks: ShapeStock[] };

const FIRST = 35, STEPS = 90;
/** Letters from # to ~, leaving out the backslash. */
const letter = (n: number) => { const code = FIRST + n; return String.fromCharCode(code >= 92 ? code + 1 : code); };
const number = (ch: string) => { const code = ch.charCodeAt(0); return (code > 92 ? code - 1 : code) - FIRST; };

export function packCloses(closes: (number | null)[]): { lo: number; hi: number; c: string } | null {
  const real = closes.filter((v): v is number => v !== null);
  if (real.length < 30) return null;
  const lo = Math.min(...real), hi = Math.max(...real);
  return { lo, hi, c: closes.map((v) => (v === null ? " " : letter(Math.round(((v - lo) / (hi - lo || 1)) * STEPS)))).join("") };
}
/** Days without trading take the close before them. Null until the first one. */
export function unpackCloses(p: { lo: number; hi: number; c: string }): (number | null)[] {
  let last: number | null = null;
  return [...p.c].map((ch) => (last = ch === " " ? last : p.lo + (number(ch) / STEPS) * (p.hi - p.lo)));
}

export const POINTS = 32;
/** `n` evenly spaced readings of a line, found by joining its points. */
export function resample(line: number[], n = POINTS): number[] {
  if (line.length === 1) return Array(n).fill(line[0]);
  return Array.from({ length: n }, (_, i) => {
    const at = (i / (n - 1)) * (line.length - 1), a = Math.floor(at), b = Math.min(line.length - 1, a + 1);
    return line[a] + (line[b] - line[a]) * (at - a);
  });
}
/** Scaled to average 0 and length 1, so that a dot product is the correlation. Null for a flat line. */
export function unit(line: number[]): number[] | null {
  const mean = line.reduce((a, b) => a + b, 0) / line.length;
  const size = Math.sqrt(line.reduce((a, b) => a + (b - mean) ** 2, 0));
  return size < 1e-9 ? null : line.map((v) => (v - mean) / size);
}
const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

export const PERIODS = [{ id: "1m", label: "1 month", n: 21 }, { id: "3m", label: "3 months", n: 63 }, { id: "6m", label: "6 months", n: 126 }, { id: "1y", label: "1 year", n: 248 }] as const;
export type Period = (typeof PERIODS)[number]["id"];

export type ShapeMatch = { s: string; n: string; g: string; /** 0 to 100. */ match: number; change: number; line: number[] };
export type Loaded = { days: string[]; market: (number | null)[]; stocks: (Omit<ShapeStock, "c" | "lo" | "hi"> & { closes: (number | null)[] })[] };
export const loadPack = (p: ShapePack): Loaded => ({ days: p.days, market: unpackCloses(p.market), stocks: p.stocks.map(({ c, lo, hi, ...s }) => ({ ...s, closes: unpackCloses({ c, lo, hi }) })) });

/** A stock that has hardly moved can match any gentle line, and shows nothing. In percent, low to high. */
const LEAST_RANGE = 4;
const slice = (closes: (number | null)[], end: number, n: number): number[] | null => {
  if (end - n + 1 < 0 || closes[end - n + 1] === null) return null;
  const line = closes.slice(end - n + 1, end + 1) as number[];
  return (Math.max(...line) / Math.min(...line) - 1) * 100 >= LEAST_RANGE ? line : null;
};

/** The closest matches ending on the latest day, best first. */
export function findMatches(data: Loaded, drawn: number[], period: Period, { bigOnly = false, most = 24 } = {}): ShapeMatch[] {
  const want = unit(resample(drawn)), n = PERIODS.find((p) => p.id === period)!.n;
  if (!want) return [];
  return data.stocks.flatMap((s) => {
    if (bigOnly && !s.big) return [];
    const line = slice(s.closes, s.closes.length - 1, n);
    const small = line && resample(line), have = small && unit(small);
    if (!have) return [];
    const r = dot(want, have);
    return r > 0.5 ? [{ s: s.s, n: s.n, g: s.g, match: Math.round(r * 100), r, change: (line.at(-1)! / line[0] - 1) * 100, line: small }] : [];
  }).sort((a, b) => b.r - a.r).slice(0, most).map(({ r: _, ...m }) => m);
}

/** A past chart this close to the drawing counts as the same shape. */
export const ALIKE = 0.9;
const AFTER = 21;
/** What stocks did against the market in the month after making this shape, over the year held. */
export function shapeRecord(data: Loaded, drawn: number[], period: Period): { shape: Record_ | null; any: Record_ | null } {
  const want = unit(resample(drawn)), n = PERIODS.find((p) => p.id === period)!.n;
  const shape: number[] = [], any: number[] = [];
  if (!want) return { shape: null, any: null };
  for (const s of data.stocks) {
    let wait = 0;
    for (let end = n - 1; end + AFTER < s.closes.length; end += 5) {
      const a = s.closes[end], b = s.closes[end + AFTER], ma = data.market[end], mb = data.market[end + AFTER];
      if (!a || !b || !ma || !mb) continue;
      const after = (b / a - mb / ma) * 100;
      any.push(after);
      const line = slice(s.closes, end, n), have = line && unit(resample(line));
      // One shape can fit for weeks in a row. Count it once a month.
      if (have && end >= wait && dot(want, have) >= ALIKE) { shape.push(after); wait = end + AFTER; }
    }
  }
  return { shape: recordOf(shape), any: recordOf(any) };
}

/* ---------- Drawings ---------- */

/** Heights from 0 (bottom) to 1 (top), left to right. */
export const PRESETS: { id: string; name: string; line: number[] }[] = [
  { id: "climb", name: "Steady climb", line: [0, 0.12, 0.2, 0.34, 0.42, 0.55, 0.63, 0.78, 0.88, 1] },
  { id: "cup", name: "Cup", line: [1, 0.72, 0.42, 0.18, 0.05, 0, 0.05, 0.18, 0.42, 0.72, 1] },
  { id: "double-bottom", name: "Double bottom", line: [1, 0.6, 0.2, 0, 0.25, 0.5, 0.25, 0.02, 0.2, 0.6, 0.95] },
  { id: "breakout", name: "Flat, then up", line: [0.12, 0.05, 0.14, 0.04, 0.12, 0.06, 0.14, 0.1, 0.4, 0.72, 1] },
  { id: "v", name: "Sharp recovery", line: [1, 0.75, 0.5, 0.25, 0, 0.25, 0.5, 0.75, 1] },
  { id: "peak", name: "Up, then down", line: [0, 0.3, 0.6, 0.88, 1, 0.85, 0.55, 0.28, 0] },
  { id: "slide", name: "Steady fall", line: [1, 0.88, 0.8, 0.66, 0.58, 0.45, 0.37, 0.22, 0.12, 0] },
];

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
/** A drawing as 24 letters for a link, and back. */
export const writeShape = (line: number[]) => resample(line, 24).map((v) => DIGITS[Math.round(Math.max(0, Math.min(1, v)) * 35)]).join("");
export function readShape(text: string | null): number[] | null {
  return text && /^[0-9a-z]{24}$/.test(text) && new Set(text).size > 1 ? [...text].map((ch) => DIGITS.indexOf(ch) / 35) : null;
}
