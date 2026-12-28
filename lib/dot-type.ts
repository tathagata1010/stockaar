// Figures written in dots, on a grid five wide and seven tall like a station board, so that a
// company's own number can be the picture. Arithmetic only.
import type { Ink, Look } from "./dots";

const GLYPH: Record<string, string[]> = {
  "0": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."], "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."], "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."], "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."], "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."], "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."], "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."], "%": ["##..#", "##..#", "...#.", "..#..", ".#...", "#..##", "#..##"], "+": ["...", "...", ".#.", "###", ".#.", "...", "..."],
  "-": ["...", "...", "...", "###", "...", "...", "..."], ".": [".", ".", ".", ".", ".", ".", "#"], ",": ["..", "..", "..", "..", "..", ".#", "#."], "₹": ["#####", "..#..", "#####", "..#..", "##...", ".##..", "..##."],
};
/** The lit squares of a figure, and how many columns it takes. Null for a character that has no shape. */
export function spell(text: string): { cells: { x: number; y: number }[]; wide: number } | null {
  let x0 = 0;
  const cells: { x: number; y: number }[] = [];
  for (const c of text) {
    const g = GLYPH[c];
    if (!g) return null;
    g.forEach((row, y) => [...row].forEach((on, x) => { if (on === "#") cells.push({ x: x0 + x, y }); }));
    x0 += g[0].length + 1;
  }
  return cells.length ? { cells, wide: x0 - 1 } : null;
}
/** Short enough for a hundred dots, and for a phone. */
export const figureFits = (text: string, n = 100) => { const s = spell(text); return !!s && s.cells.length <= n && s.wide <= 36; };

/** The figure in the middle, and the dots it does not need in a line under it that goes the way the figure does. */
export function asFigure(text: string, n: number, w: number, h: number, way: -1 | 0 | 1, ink: Ink): Look[] {
  const s = spell(text);
  if (!s) return [];
  const step = Math.min((w - 24) / s.wide, (h - 90) / 7, 21), tall = step * 7, x0 = (w - step * s.wide) / 2, y0 = Math.max(8, (h - tall - 62) / 2), spare = n - s.cells.length;
  const long = Math.min(w - 24, Math.max(step * s.wide, 200)), base = y0 + tall + 38, r = Math.min(2.6, (long / Math.max(1, spare)) * 0.4);
  return [
    ...s.cells.slice(0, n).map((c) => ({ x: x0 + (c.x + 0.5) * step, y: y0 + (c.y + 0.5) * step, r: step * 0.42, c: ink })),
    ...Array.from({ length: Math.max(0, spare) }, (_, i) => { const t = spare > 1 ? i / (spare - 1) : 0; return { x: (w - long) / 2 + t * long, y: base - way * 20 * (t * t * (3 - 2 * t) - 0.5), r, c: "soft" as Ink }; }),
  ];
}
