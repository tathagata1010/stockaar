// The picture at the top of the home page: every company as a dot, sized by what the whole
// company is worth. Ask a question and the ones that pass gather in the middle.
// This file is only arithmetic, so it can be tested without a screen.

/** What the server sends: one entry a company, largest first, and which of them pass each question. */
export type Field = {
  symbols: string[];
  names: string[];
  /** The sectors, and which of them each company is in. */
  kinds: string[];
  kind: number[];
  /** Change today, in tenths of a percent. */
  move: number[];
  /** Those whose change is not known. They keep their dot, so a count here is the count on the list. */
  quiet: number[];
  /** Where everyone stands: x, y and radius in thousandths of the picture's radius, one after the other. */
  at: number[];
  /** How many rose and fell, of every company with a price. */
  rose: number;
  fell: number;
  /** The whole market in words, for when nothing is being asked. */
  whole: { n: number; says: string; finding: string };
  asks: FieldAsk[];
};
export type FieldAsk = {
  id: string; href: string; /** The same thing as someone would type it. */ ask: string; /** On the button. */ label: string;
  /** After the count: "116 earn well and owe little". */ says: string;
  /** What is surprising about them, and one thing more (lib/field-facts.ts). */ finding?: string; more?: string;
  hits: number[]; /** The same three numbers for each one that passes. */ at: number[];
  /** Where they stand in groups, the name of each. */ tags?: FieldTag[];
};
/** A name for a group of dots: the middle of the name, in thousandths of the picture's radius. `on` is the one the finding is about. */
export type FieldTag = { name: string; n: number; x: number; y: number; on?: boolean };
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

/** Half the width and height of a group's name on the smallest phone, beside the picture's radius. */
const halfTag = (t: { name: string; n: number }) => ({ w: ((t.name.length + String(t.n).length + 1) * 6.2 + 16) / 2 / 150, h: 10 / 150 });
/** Every order of a short list. */
const orders = (n: number): number[][] => (n < 2 ? [[0]] : orders(n - 1).flatMap((o) => Array.from({ length: n }, (_, k) => [...o.slice(0, k), n - 1, ...o.slice(k)])));
/** A group of dots with its name standing on its lower edge. */
type Patch = { name: string; who: number[]; spots: Spot[]; far: number };

/**
 * The ones that pass, each standing with its own kind and the groups set close together, so that the largest
 * kind is seen without reading. Kinds with only a few go together. Null when there is nothing to tell apart.
 */
export function grouped(worth: number[], kinds: string[], named: string | null = null): { at: number[]; tags: FieldTag[] } | null {
  const n = worth.length, counts = new Map<string, number>(), few = Math.max(4, Math.ceil(n * 0.075));
  kinds.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1));
  const big = [...counts].filter(([k, c]) => c >= few && k !== "Other").sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
  if (n < 24 || big.length < 2) return null;
  const kindOf = (i: number) => (big.includes(kinds[i]) ? kinds[i] : "Others"), names = kinds.some((k) => !big.includes(k)) ? [...big, "Others"] : big, size = (i: number) => 0.5 + worth[i] ** 0.31;
  const groups = names.map((name): Patch => { const who = worth.map((_, i) => i).filter((i) => kindOf(i) === name), spots = pack(who.map(size), 0.03); return { name, who, spots, far: size(who[0]) / spots[0].r }; });
  // Room for the names, between one group and the next.
  const pad = Math.sqrt(groups.reduce((a, g) => a + g.far ** 2, 0)) * 0.055;
  const lay = (order: number[]) => { const at = pack(order.map((j) => groups[j].far), pad); return groups.map((_, j) => at[order.indexOf(j)]); };
  const tight = orders(groups.length).map(lay).sort((a, b) => b[0].r - a[0].r).slice(0, 24);
  // Of the closest arrangements, a few whose names are in the clear: off each other, off other groups, inside the ring.
  const tried: { places: Spot[]; cost: number }[] = [];
  for (const places of tight) {
    let best = places, least = Infinity;
    for (let t = 0; t < 40; t++) {
      const turn = (t / 40) * 2 * Math.PI, at = places.map((p) => ({ x: (p.x * Math.cos(turn) - p.y * Math.sin(turn)) * 0.86, y: (p.x * Math.sin(turn) + p.y * Math.cos(turn)) * 0.86, r: p.r * 0.86 }));
      const cost = (1 - places[0].r / tight[0][0].r) * 1.2 + inTheWay(groups.map((g, i) => tagOf(g, dotsOf(g, at[i]))), at.map((a) => [a]));
      if (cost < least - 1e-9) { best = at; least = cost; }
    }
    tried.push({ places: best, cost: least });
  }
  tried.sort((a, b) => a.cost - b.cost);
  // Then the dots are let go: they grow and settle against each other, and the largest that fits is kept.
  let pick = groups.map((g, i) => dotsOf(g, tried[0].places[i])), score = -Infinity;
  for (const { places } of tried.slice(0, n > 90 ? 1 : 2)) {
    const from = groups.map((g, i) => dotsOf(g, places[i])), most = 0.17 / Math.max(...from.flat().map((d) => d.r));
    let low = 1, high = 1.6, kept = from;
    for (let k = 0; k < 4; k++) { const by = (low + high) / 2, next = by > most ? null : settle(from, by); if (next) { kept = next; low = by; } else high = by; }
    const value = low - inTheWay(groups.map((g, i) => tagOf(g, kept[i])), kept) * 1.5;
    if (value > score) { score = value; pick = kept; }
  }
  const out: number[] = new Array(n * 3), whole = (v: number) => Math.round(v * 1000);
  groups.forEach((g, j) => g.who.forEach((i, k) => { const d = pick[j][k]; out[i * 3] = whole(d.x); out[i * 3 + 1] = whole(d.y); out[i * 3 + 2] = whole(d.r); }));
  return { at: out, tags: groups.map((g, j) => { const t = tagOf(g, pick[j]); return { ...t, x: whole(t.x), y: whole(t.y), ...(g.name === named && { on: true }) }; }) };
}
const dotsOf = (g: Patch, b: Spot): Spot[] => g.spots.map((s) => ({ x: b.x + s.x * b.r, y: b.y + s.y * b.r, r: s.r * b.r }));
/** Just under the lowest dot of its group, and in line with it. */
function tagOf(g: Patch, dots: Spot[]): FieldTag {
  const low = dots.reduce((a, d) => (d.y + d.r > a.y + a.r ? d : a)), w = halfTag({ name: g.name, n: g.who.length }).w;
  return { name: g.name, n: g.who.length, x: Math.max(w - 1, Math.min(1 - w, low.x)), y: Math.min(0.99, low.y + low.r + 0.045) };
}
/** How badly the names lie on each other, on the dots of other groups, or over the edge. Nothing at all is 0. */
function inTheWay(tags: FieldTag[], dots: Spot[][]): number {
  let cost = 0;
  tags.forEach((a, i) => {
    const A = halfTag(a);
    cost += Math.max(0, Math.abs(a.x) + A.w - 1) * 6 + Math.max(0, a.y + A.h - 1) * 6;
    tags.forEach((b, j) => {
      if (j === i) return;
      const B = halfTag(b);
      cost += Math.max(0, A.w + B.w + 0.02 - Math.abs(a.x - b.x)) * Math.max(0, A.h + B.h + 0.02 - Math.abs(a.y - b.y)) * 40;
      let most = 0;
      for (const c of dots[j]) most = Math.max(most, c.r - Math.hypot(Math.max(0, Math.abs(a.x - c.x) - A.w), Math.max(0, Math.abs(a.y - c.y) - A.h)));
      cost += most * 1.5;
    });
  });
  return cost;
}
/** The dots drawn `by` times larger, pushed apart until none is on another, with room for a name between two groups. Null when they do not fit. */
function settle(groups: Spot[][], by: number): Spot[][] | null {
  const dots = groups.flatMap((g, j) => g.map((d) => ({ x: d.x, y: d.y, r: d.r * by, g: j }))), n = dots.length, OUT = 0.865, STEPS = 120, CALM = 45;
  let worst = 0;
  for (let step = 0; step < STEPS; step++) {
    if (step < STEPS - CALM) {
      const mid = groups.map(() => ({ x: 0, y: 0, n: 0 }));
      for (const d of dots) { const m = mid[d.g]; m.x += d.x; m.y += d.y; m.n++; }
      for (const d of dots) { const m = mid[d.g]; d.x += (m.x / m.n - d.x) * 0.09 - d.x * 0.012; d.y += (m.y / m.n - d.y) * 0.09 - d.y * 0.012; }
    }
    worst = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = dots[i], b = dots[j], dx = b.x - a.x, dy = b.y - a.y, same = a.g === b.g, reach = a.r + b.r + (same ? 0.012 : 0.17), d2 = dx * dx + dy * dy;
      if (d2 >= reach * reach) continue;
      const far = Math.sqrt(d2) || 1e-6, need = same ? reach : a.r + b.r + 0.07 + 0.1 * (Math.abs(dy) / far);
      if (far >= need) continue;
      const push = (need - far) / 2, ux = dx / far, uy = dy / far;
      worst = Math.max(worst, need - far);
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    }
    for (const d of dots) { const far = Math.hypot(d.x, d.y), most = OUT - d.r; if (far > most) { worst = Math.max(worst, far - most); d.x *= most / far; d.y *= most / far; } }
  }
  if (worst > 0.009) return null;
  let k = 0;
  return groups.map((g) => g.map(() => { const { x, y, r } = dots[k++]; return { x, y, r }; }));
}

/** What a company is worth beside the largest, read back from how large it is drawn. */
export const worthOf = (f: Field, i: number): number => (f.at[i * 3 + 2] / f.at[2]) ** (1 / 0.31);

const TURN = Math.PI * (3 - Math.sqrt(5));
/** Where the ones that do not pass go: a fine ring around the picture. `n` counts them from 0. */
export function ring(n: number, of: number): Spot {
  const far = Math.sqrt(0.88 ** 2 + ((n + 0.5) / of) * (0.985 ** 2 - 0.88 ** 2));
  return { x: Math.cos(n * TURN) * far, y: Math.sin(n * TURN) * far, r: 0.0065 };
}

/* ---------- Names on a picture ---------- */

/** A name among the dots: the middle of it. */
export type Chip = { x: number; y: number; text: string; n: number; on?: boolean };
/** How wide a name's label is drawn, near enough. */
export const chipWide = (t: Chip, label: number) => (t.text.length * 0.56 + String(t.n).length * 0.62 + 0.32 + 1.24) * label + 4;
/** Labels moved off one another and kept inside the picture. */
export function apart(chips: Chip[], label: number, w: number, h: number): Chip[] {
  const out = chips.map((t) => ({ ...t })), tall = label * 1.52 + 4 + label * 0.2;
  for (let turn = 0; turn < 60; turn++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const a = out[i], b = out[j], dx = b.x - a.x, dy = b.y - a.y, wide = (chipWide(a, label) + chipWide(b, label)) / 2 + label * 0.3;
      if (Math.abs(dx) >= wide || Math.abs(dy) >= tall) continue;
      moved = true;
      // Whichever way is shorter: up and down, or side to side.
      if (tall - Math.abs(dy) < wide - Math.abs(dx)) { const by = (tall - Math.abs(dy)) / 2 + 0.5, s = dy < 0 ? -1 : 1; a.y -= by * s; b.y += by * s; }
      else { const by = (wide - Math.abs(dx)) / 2 + 0.5, s = dx < 0 ? -1 : 1; a.x -= by * s; b.x += by * s; }
    }
    for (const t of out) { const half = chipWide(t, label) / 2; t.x = Math.max(half, Math.min(w - half, t.x)); t.y = Math.max(tall / 2, Math.min(h - tall / 2, t.y)); }
    if (!moved) break;
  }
  return out;
}
