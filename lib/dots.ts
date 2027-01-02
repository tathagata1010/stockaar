// Where dots stand in each picture. One dot is always one real thing: a company, a rupee of
// sales, a share. Moving from one picture to the next, the same dots fly to new places, so
// the reader sees what became of what. Only arithmetic here; components/anim/DotStage.tsx draws.
import { pack } from "./field";

/** Colours by name, looked up from the theme when drawn. */
export type Ink = "up" | "down" | "warn" | "d1" | "d2" | "d3" | "d4" | "soft" | "mark" | "fg";
export type Look = { x: number; y: number; r: number; c: Ink; /** 0 to 1. */ a?: number };
/** Words beside the dots. `x`, `y` is the middle of the side they hang from. */
export type Tag = { x: number; y: number; at: "above" | "below" | "right"; big: string; small?: string; wide: number };
export type Picture = { looks: Look[]; tags: Tag[]; /** A dashed line across, and what it marks. */ rule?: { y: number; label: string; /** Middle of the words. At the right end when left out. */ x?: number; /** Above the line, not under it. */ over?: boolean } };

/**
 * Whole numbers that add up to `total`. Each is its share rounded, and the largest takes up
 * what rounding leaves over, so that a small part always matches the figure in the sentence.
 */
export function shareOut(values: number[], total = 100): number[] {
  const sum = values.reduce((a, b) => a + Math.max(0, b), 0);
  if (!(sum > 0)) return values.map(() => 0);
  const out = values.map((v) => Math.round((Math.max(0, v) / sum) * total)), top = values.indexOf(Math.max(...values));
  out[top] += total - out.reduce((a, b) => a + b, 0);
  return out;
}

/** `n` values spread evenly over a longer list, first and last included. */
export const spread = (list: number[], n: number): number[] => Array.from({ length: n }, (_, i) => list[Math.round((i / (n - 1)) * (list.length - 1))]);

const PAD = 10;

/** One dot after another along a line, green above where it began and red below. */
export function asLine(values: number[], w: number, h: number, marks: { i: number; text: string }[] = [], began = ""): Picture {
  // No taller than it is wide, or a steady year looks like a cliff.
  const tall = Math.min(h, w * 0.92), above = (h - tall) / 2, lo = Math.min(...values), hi = Math.max(...values), top = above + 44, foot = above + tall - 44, r = Math.min(3.6, Math.max(2.4, w / 125));
  const X = (i: number) => PAD + (i / (values.length - 1)) * (w - PAD * 2), Y = (v: number) => (hi === lo ? (top + foot) / 2 : foot - ((v - lo) / (hi - lo)) * (foot - top));
  const looks: Look[] = values.map((v, i) => ({ x: X(i), y: Y(v), r: i === values.length - 1 ? r * 1.9 : r, c: v >= values[0] ? "up" : "down" }));
  // The words on the starting line stand where the dots are furthest from them, over it or under it.
  const from = Y(values[0]), half = Math.min(80, w / 4), named = marks.map(({ i }) => ({ x: X(i), y: Y(values[i]) + (values[i] >= (hi + lo) / 2 ? -20 : 20) }));
  const spots = [1, -1].flatMap((side) => Array.from({ length: 15 }, (_, i) => half + 2 + (i / 14) * (w - half * 2 - 4)).reverse().map((x) => ({ x, over: side < 0, room: Math.min(...[...looks, ...named].filter((l) => Math.abs(l.x - x) < half).map((l) => Math.abs(l.y - from - side * 12))) })));
  const best = spots.reduce((a, b) => (b.room > a.room + 1 ? b : a));
  const wide = 96, inside = (x: number) => Math.max(wide / 2, Math.min(w - wide / 2, x));
  return { looks, rule: { y: from, label: began, x: best.x, over: best.over }, tags: marks.map(({ i, text }) => ({ x: inside(X(i)), y: Y(values[i]) + (values[i] >= (hi + lo) / 2 ? -10 : 10), at: values[i] >= (hi + lo) / 2 ? "above" : "below", big: text, wide })) };
}

/** Dots stacked in columns, each filled from the floor up. */
export function asColumns(counts: number[], w: number, h: number, { inks, top = 30, foot = 28, most = 9, fill = 0.62 }: { inks: (column: number) => Ink; top?: number; foot?: number; most?: number; fill?: number }): { looks: Look[]; columns: { x: number; top: number; wide: number }[]; floor: number } {
  const step = w / counts.length, tallest = Math.max(1, ...counts), room = h - top - foot;
  // The largest dot that still lets the tallest column fit.
  let size = most * 2;
  while (size > 2 && Math.ceil(tallest / Math.max(1, Math.floor((step * fill) / size))) * size > room) size -= 0.2;
  const across = Math.max(1, Math.floor((step * fill) / size)), floor = h - foot, looks: Look[] = [], columns: { x: number; top: number; wide: number }[] = [];
  counts.forEach((n, k) => {
    const middle = step * (k + 0.5);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / across), inRow = row === Math.floor((n - 1) / across) ? n - row * across : across;
      looks.push({ x: middle + ((i % across) - (inRow - 1) / 2) * size, y: floor - size / 2 - row * size, r: size * 0.42, c: inks(k) });
    }
    columns.push({ x: middle, top: floor - Math.ceil(n / across) * size, wide: step });
  });
  return { looks, columns, floor };
}

/** One group of dots set close around a point. */
function bunch(n: number): { spots: { x: number; y: number }[]; far: number } {
  if (n < 1) return { spots: [], far: 0 };
  const p = pack(Array.from({ length: n }, () => 1), 0.16), one = p[0].r;
  return { spots: p.map((s) => ({ x: s.x / one, y: s.y / one })), far: 1 / one };
}

/** Groups, each with its words: the largest on the left and the others beside it, or on a tall stage the largest on top and the others in a row below. */
export function asGroups(parts: { n: number; big: string; small: string; ink: Ink }[], w: number, h: number): Picture {
  const groups = parts.map((p) => bunch(p.n)), main = parts.indexOf(parts.reduce((a, b) => (b.n > a.n ? b : a))), rest = parts.map((_, i) => i).filter((i) => i !== main && parts[i].n > 0);
  const looks: Look[] = [], tags: Tag[] = [], middle: { x: number; y: number }[] = [], widest = Math.max(0, ...rest.map((i) => groups[i].far));
  const label = (i: number, x: number, y: number, at: Tag["at"], wide: number) => tags.push({ x, y, at, big: parts[i].big, small: parts[i].small, wide });
  let r = 10;
  if (rest.length && h > w * 0.95) {
    const step = w / rest.length, words = 62;
    while (r > 1.5 && (groups[main].far * r * 2 > w * 0.7 || widest * r * 2 > step - 14 || (groups[main].far + widest) * r * 2 + words * 2 + 18 > h)) r -= 0.1;
    const R = groups[main].far * r, low = widest * r, top = (h - (R + low) * 2 - words * 2 - 18) / 2;
    middle[main] = { x: w / 2, y: top + R };
    label(main, w / 2, top + R * 2 + 8, "below", Math.max(140, R * 2));
    // The words of the row below start at one height, so they read across.
    rest.forEach((i, k) => { const x = step * (k + 0.5); middle[i] = { x, y: top + R * 2 + words + 18 + low }; label(i, x, top + R * 2 + words + 18 + low * 2 + 8, "below", step - 8); });
  } else {
    const slot = 46, tall = (d: number) => rest.reduce((sum, i) => sum + Math.max(slot, groups[i].far * d * 2 + 10), 0);
    while (r > 1.5 && (groups[main].far * r * 2 > (rest.length ? w * 0.46 : w * 0.8) || groups[main].far * r * 2 > h - 70 || tall(r) > h - 8 || Math.max(110, groups[main].far * r * 2) + widest * r * 2 + 124 > w)) r -= 0.1;
    const R = groups[main].far * r, half = Math.max(55, R), cx = rest.length ? half + 4 : w / 2, cy = h / 2 - 20, side = cx + half + Math.max(18, w * 0.05) + widest * r;
    middle[main] = { x: cx, y: cy };
    label(main, cx, cy + R + 8, "below", Math.max(110, R * 2));
    let y = (h - tall(r)) / 2;
    for (const i of rest) {
      const height = Math.max(slot, groups[i].far * r * 2 + 10);
      middle[i] = { x: side, y: y + height / 2 };
      label(i, side + widest * r + 10, y + height / 2, "right", Math.max(80, w - side - widest * r - 12));
      y += height;
    }
  }
  parts.forEach((p, i) => groups[i].spots.forEach((s) => looks.push({ x: middle[i].x + s.x * r, y: middle[i].y + s.y * r, r: r * 0.92, c: p.ink })));
  return { looks, tags };
}

/**
 * Groups in a grid, each a ring of dots around whatever stands in its middle. The dots are one
 * size throughout, so a ring that is further round, or a second one, is simply more.
 */
export function asOrbits(parts: { n: number; ink: Ink }[], w: number, h: number, cols: number, { core = 23, words = 40 }: { /** Room kept clear in the middle. */ core?: number; /** Height of the words under each. */ words?: number } = {}): { looks: Look[]; middles: { x: number; y: number; below: number; wide: number }[] } {
  const rows = Math.ceil(parts.length / cols), wide = w / cols, tall = h / rows, room = Math.min(wide / 2 - 3, (tall - words - 8) / 2);
  const ring = (k: number, d: number) => { const R = core + d * (k + 0.7); return { R, holds: Math.floor((2 * Math.PI * R) / d) }; };
  const far = (n: number, d: number) => { let k = 0; for (let left = n; ; k++) { left -= ring(k, d).holds; if (left <= 0) return ring(k, d).R + d / 2; } };
  let d = 11;
  while (d > 3 && far(Math.max(1, ...parts.map((p) => p.n)), d) > room) d -= 0.1;
  const looks: Look[] = [], reach = Array.from({ length: rows }, (_, r) => Math.max(...parts.slice(r * cols, (r + 1) * cols).map((p) => far(Math.max(1, p.n), d)))), all = reach.reduce((n, r) => n + r * 2 + words + 8, 0);
  let top = Math.max(0, (h - all) / 2);
  const tops = reach.map((r) => { const at = top; top += r * 2 + words + 8 + Math.max(0, (h - all) / 2 / rows); return at; });
  const middles = parts.map((p, i) => {
    const r = Math.floor(i / cols), inRow = Math.min(cols, parts.length - r * cols), x = w / 2 + ((i % cols) - (inRow - 1) / 2) * wide, y = tops[r] + reach[r];
    for (let k = 0, left = p.n; left > 0; k++) {
      const { R, holds } = ring(k, d);
      for (let j = 0; j < Math.min(left, holds); j++) { const turn = (j / holds) * Math.PI * 2 - Math.PI / 2; looks.push({ x: x + Math.cos(turn) * R, y: y + Math.sin(turn) * R, r: d * 0.4, c: p.ink }); }
      left -= holds;
    }
    return { x, y, below: tops[r] + reach[r] * 2 + 6, wide };
  });
  return { looks, middles };
}

/** Two rings cut into equal arcs, one for each answer. */
export function asRing(inks: Ink[], n: number, x: number, y: number, R: number): Look[] {
  const rows = 2, each = Math.ceil(n / rows), gap = inks.length > 1 ? 0.12 : 0;
  return Array.from({ length: n }, (_, i) => {
    const row = i % rows, along = Math.floor(i / rows) / each * inks.length, arc = Math.min(inks.length - 1, Math.floor(along)), turn = ((arc + gap / 2 + (along - arc) * (1 - gap) + 0.02) / inks.length) * Math.PI * 2 - Math.PI / 2, far = R - row * R * 0.17;
    return { x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far, r: Math.max(1.6, R * 0.052), c: inks[arc] };
  });
}

/** Everyone together in the middle, for a moment's wait. */
export function asHive(n: number, w: number, h: number, ink: (i: number) => Ink = () => "soft"): Look[] {
  const { spots, far } = bunch(n), r = Math.min(7, (Math.min(w, h) * 0.36) / far);
  return spots.map((s, i) => ({ x: w / 2 + s.x * r, y: h / 2 + s.y * r, r: r * 0.92, c: ink(i) }));
}

/** Where row `k` of a list begins: its words first, then its dots. */
export const listTop = (k: number, rows: number, h: number) => Math.max(0, (h - Math.min(h, rows * 74)) / 2) + k * Math.min(74, h / rows);
/** Dots in a line under each name, as many as the name has earned. Two lines where there is room. */
export function asLists(rows: { n: number; ink: Ink }[], w: number, h: number): Look[] {
  const deep = Math.min(74, h / rows.length) >= 60 ? 2 : 1, across = Math.ceil(Math.max(1, ...rows.map((r) => r.n)) / deep), step = Math.min(11, (w - 8) / across);
  return rows.flatMap((r, k) => Array.from({ length: r.n }, (_, i) => ({ x: 4 + (Math.floor(i / deep) + 0.5) * step, y: listTop(k, rows.length, h) + 40 + (i % deep) * step, r: step * 0.4, c: r.ink })));
}

/** One dot for each company in rows of ten or more, and a ring's worth of room for the one that matters. */
export function asRank(of: number, at: number, w: number, h: number, across = 10): Picture {
  const rows = Math.ceil(of / across), step = Math.min((w - 20) / across, (h - 40) / rows, 30), x0 = (w - step * across) / 2, y0 = (h - step * rows) / 2 + 8;
  return { looks: Array.from({ length: of }, (_, i) => ({ x: x0 + ((i % across) + 0.5) * step, y: y0 + (Math.floor(i / across) + 0.5) * step, r: step * (i === at - 1 ? 0.46 : 0.3), c: i === at - 1 ? "mark" as Ink : "soft" as Ink })), tags: [{ x: x0 + step * 1.5, y: y0 - 4, at: "above", big: "", small: "Largest first", wide: 100 }] };
}
/** A shape filled with dots. `lit` is a grid of what belongs to it. Any dots left over sit behind the others. */
export function asLetter(lit: boolean[][], n: number, w: number, h: number): Look[] {
  const cells = lit.flatMap((row, y) => row.flatMap((on, x) => (on ? [{ x, y }] : [])));
  if (!cells.length) return asHive(n, w, h);
  // The widest spacing that still fits every dot in.
  const pick = (gap: number) => cells.filter((c) => c.x % gap === 0 && c.y % gap === 0);
  let gap = 1;
  while (pick(gap + 1).length >= n * 0.7 && gap < 8) gap++;
  const spots = pick(gap), kept = Array.from({ length: Math.min(n, spots.length) }, (_, i) => spots[Math.floor((i / Math.min(n, spots.length)) * spots.length)]);
  const x = kept.map((c) => c.x), y = kept.map((c) => c.y), lo = [Math.min(...x), Math.min(...y)], wide = Math.max(...x) - lo[0] || 1, tall = Math.max(...y) - lo[1] || 1, k = Math.min((w * 0.7) / wide, (h - 40) / tall, 9);
  return Array.from({ length: n }, (_, i) => { const c = kept[i % kept.length]; return { x: w / 2 + (c.x - lo[0] - wide / 2) * k, y: h / 2 + (c.y - lo[1] - tall / 2) * k, r: Math.min(7, gap * k * 0.42), c: "d1" as Ink }; });
}

/** One round field, laid like the seeds of a sunflower. `kind` 0 stands in the middle, 1 in the ring around it, and everyone else outside, so whoever changes kind flies in or out. */
export function asSeeds(kind: number[], w: number, h: number, inks: [Ink, Ink, Ink]): Look[] {
  const order = kind.map((k, i) => ({ k, i })).sort((a, b) => a.k - b.k || a.i - b.i), gap = 7, R = Math.min(w, h) / 2 - 3;
  // Those in the middle are few, so each is given more room and drawn larger.
  const grow = kind.filter((k) => k < 2).length < kind.length / 4 ? 1.7 : 1.2, room = (k: number) => (k === 2 ? 1 : grow * grow);
  const parted = [0, Number(kind.includes(0)), Number(kind.includes(0)) + Number(kind.includes(1))], step = (R - gap * parted[2]) / Math.sqrt(kind.reduce((a, k) => a + room(k), 0)), out: Look[] = new Array(kind.length);
  let filled = 0;
  order.forEach(({ k, i }, n) => {
    const far = step * Math.sqrt(filled + room(k) / 2) + gap * parted[k], turn = n * 2.399963;
    filled += room(k);
    out[i] = { x: w / 2 + Math.cos(turn) * far, y: h / 2 + Math.sin(turn) * far, r: step * (k === 2 ? 0.66 : grow * 0.74), c: inks[k] };
  });
  return out;
}
