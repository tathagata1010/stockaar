// The picture at the top of the home page: every company as a dot, sized by what the whole
// company is worth. Ask a question and the ones that pass gather in the middle.
// This file is only arithmetic, so it can be tested without a screen.

/** What the server sends: one entry a company, largest first, and which of them pass each question. */
export type Field = {
  symbols: string[];
  names: string[];
  /** Change today, in tenths of a percent. */
  move: number[];
  /** Where everyone stands: x, y and radius in thousandths of the picture's radius, one after the other. */
  at: number[];
  /** How many rose and fell, of every company with a price. */
  rose: number;
  fell: number;
  asks: FieldAsk[];
};
export type FieldAsk = { id: string; href: string; /** The same thing as someone would type it. */ ask: string; /** On the button. */ label: string; /** After the count: "116 earn well and owe little". */ says: string; hits: number[]; /** The same three numbers for each one that passes. */ at: number[] };
export type Spot = { x: number; y: number; r: number };

type Link = { c: Spot; next: Link; prev: Link };

/** Puts c against both a and b. */
function rest(b: Spot, a: Spot, c: Spot): void {
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, a2 = (a.r + c.r) ** 2, b2 = (b.r + c.r) ** 2;
  if (!d2) { c.x = a.x + c.r; c.y = a.y; return; }
  const far = a2 > b2, x = (d2 + (far ? b2 - a2 : a2 - b2)) / (2 * d2), y = Math.sqrt(Math.max(0, (far ? b2 : a2) / d2 - x * x));
  c.x = far ? b.x - x * dx - y * dy : a.x + x * dx - y * dy;
  c.y = far ? b.y - x * dy + y * dx : a.y + x * dy + y * dx;
}
const touching = (a: Spot, b: Spot) => { const r = a.r + b.r - 1e-6; return r > 0 && r * r > (b.x - a.x) ** 2 + (b.y - a.y) ** 2; };
const fromMiddle = ({ c: a, next: { c: b } }: Link) => { const r = a.r + b.r; return ((a.x * b.r + b.x * a.r) / r) ** 2 + ((a.y * b.r + b.y * a.r) / r) ** 2; };

/**
 * Circles set against each other around a middle, none covering another, scaled to fit a
 * circle of radius 1. The method is Wang and others' "front chain" (2006), as D3 uses it.
 */
export function pack(radii: number[], gap = 0): Spot[] {
  const spots: Spot[] = radii.map((r) => ({ x: 0, y: 0, r: r + gap })), n = spots.length;
  if (n > 1) { spots[0].x = -spots[1].r; spots[1].x = spots[0].r; }
  if (n > 2) {
    rest(spots[1], spots[0], spots[2]);
    const link = (c: Spot) => ({ c }) as Link;
    let a = link(spots[0]), b = link(spots[1]);
    const third = link(spots[2]);
    a.next = third.prev = b; b.next = a.prev = third; third.next = b.prev = a;
    next: for (let i = 3; i < n; i++) {
      rest(a.c, b.c, spots[i]);
      const c = link(spots[i]);
      let j = b.next, k = a.prev, sj = b.c.r, sk = a.c.r;
      do {
        if (sj <= sk) { if (touching(j.c, c.c)) { b = j; a.next = b; b.prev = a; i--; continue next; } sj += j.c.r; j = j.next; }
        else { if (touching(k.c, c.c)) { a = k; a.next = b; b.prev = a; i--; continue next; } sk += k.c.r; k = k.prev; }
      } while (j !== k.next);
      c.prev = a; c.next = b; a.next = b.prev = b = c;
      let near = fromMiddle(a), l = c.next;
      while (l !== b) { const f = fromMiddle(l); if (f < near) { a = l; near = f; } l = l.next; }
      b = a.next;
    }
  }
  const cx = (Math.max(...spots.map((s) => s.x + s.r)) + Math.min(...spots.map((s) => s.x - s.r))) / 2, cy = (Math.max(...spots.map((s) => s.y + s.r)) + Math.min(...spots.map((s) => s.y - s.r))) / 2;
  const far = Math.max(...spots.map((s) => Math.hypot(s.x - cx, s.y - cy) + s.r), 1e-6);
  return spots.map((s) => ({ x: (s.x - cx) / far, y: (s.y - cy) / far, r: (s.r - gap) / far }));
}

const flat = (spots: Spot[], scale = 1) => spots.flatMap((s) => [s.x, s.y, s.r].map((v) => Math.round(v * scale * 1000)));

/** Everyone, close together. `worth` is the value of each company beside the largest, 0 to 1, largest first. */
export const everyone = (worth: number[]): number[] => flat(pack(worth.map((w) => Math.max(0.1, w ** 0.31)), 0.014));

/** The ones that pass, filling the middle. A short list is drawn larger, up to a limit. */
export function gathered(worth: number[]): number[] {
  const spots = pack(worth.map((w) => 0.35 + w ** 0.31), 0.04), widest = Math.max(...spots.map((s) => s.r), 1e-6);
  return flat(spots, Math.min(0.78, 0.17 / widest));
}

/** What a company is worth beside the largest, read back from how large it is drawn. */
export const worthOf = (f: Field, i: number): number => (f.at[i * 3 + 2] / f.at[2]) ** (1 / 0.31);

const TURN = Math.PI * (3 - Math.sqrt(5));
/** Where the ones that do not pass go: a fine ring around the picture. `n` counts them from 0. */
export function ring(n: number, of: number): Spot {
  const far = Math.sqrt(0.88 ** 2 + ((n + 0.5) / of) * (0.985 ** 2 - 0.88 ** 2));
  return { x: Math.cos(n * TURN) * far, y: Math.sin(n * TURN) * far, r: 0.0065 };
}
