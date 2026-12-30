// The turn of the year, told by market days: one dot for each. The old year's dots spell its
// number, green when the Nifty rose and red when it fell, and land again as the new one. It shows
// itself for a week around 1 January on India's clock and needs nobody to switch it on or off.
// Only arithmetic; components/newyear draws it.
import { holidaysKnown, isTradingDay } from "./constants";
import { shareOut, type Ink, type Look } from "./dots";
import type { Scene } from "./story";

const DAY = 86_400_000, IST = 5.5 * 3_600_000;

export type Season = { /** The year that ends. */ year: number; next: number; /** When the new one begins in India. */ midnight: number; over: boolean };
/** From 29 December until the end of `last` January. Null on every other day. */
export function seasonAt(now: number, last = 5): Season | null {
  const d = new Date(now + IST), y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
  const year = m === 11 && day >= 29 ? y : m === 0 && day <= last ? y - 1 : null;
  if (year === null) return null;
  const midnight = Date.UTC(year + 1, 0, 1) - IST;
  return { year, next: year + 1, midnight, over: now >= midnight };
}

/** The market days of a year, as "2027-01-01", or null while its holidays are not known. */
export function marketDays(year: number): string[] | null {
  if (!holidaysKnown(year)) return null;
  const out: string[] = [];
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += DAY) if (isTradingDay(t)) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export type YearDays = {
  /** Each day that has traded: its date and by how many percent the Nifty 50 moved. */
  done: [day: string, move: number][];
  /** Days of the old year still to come. */ left: number;
  /** Days on the new year's calendar. */ ahead: number; /** False when that is only the usual number. */ known: boolean;
};
/** What a year usually has, for the days before its holidays are announced. */
const USUAL = 248;
export function yearDays(year: number, days: string[], closes: (number | null)[]): YearDays {
  const done: YearDays["done"] = [], all = marketDays(year), next = marketDays(year + 1);
  let before: number | null = null;
  days.forEach((d, i) => {
    const c = closes[i];
    if (!c) return;
    if (before && d.startsWith(`${year}-`)) done.push([d, Math.round((c / before - 1) * 1000) / 10]);
    before = c;
  });
  // A year the prices do not reach back to the start of is not told by halves.
  const whole = done.length > 0 && done[0][0] <= `${year}-01-05`, last = done.at(-1)?.[0] ?? "";
  return { done: whole ? done : [], left: whole ? (all ?? []).filter((d) => d > last).length : 0, ahead: next?.length ?? USUAL, known: !!next };
}

/** "8 April: the Nifty rose 3.8%" */
export function tellDay([day, move]: YearDays["done"][number]): string {
  const when = new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
  return `${when}: the Nifty ${Math.abs(move) < 0.05 ? "hardly moved" : `${move > 0 ? "rose" : "fell"} ${Math.abs(move).toFixed(1)}%`}`;
}

/** The last picture of the film of the year, while the new one is young. */
export const closing = ({ year, ahead }: { year: number; ahead: number }): Scene => ({ kind: "figure", text: String(year + 1), way: 0, ink: "fg", says: "Happy New Year", note: `${year + 1} has ${ahead} market days. Nobody knows yet what they hold.` });

/* ---------- Digits made of dots ---------- */

type Pt = [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Pt[] => Array.from({ length: 61 }, (_, i) => { const a = ((from + ((to - from) * i) / 60) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const curve = ([ax, ay]: Pt, [bx, by]: Pt, [cx, cy]: Pt, [dx, dy]: Pt): Pt[] => Array.from({ length: 31 }, (_, i) => { const t = i / 30, u = 1 - t; return [u ** 3 * ax + 3 * u * u * t * bx + 3 * u * t * t * cx + t ** 3 * dx, u ** 3 * ay + 3 * u * u * t * by + 3 * u * t * t * cy + t ** 3 * dy]; });
/** Across and down, in heights of a digit. */
const WIDE = 0.62, GAP = 0.24;
const SIX: Pt[] = [...curve([0.5, 0], [0.24, 0.1], [0, 0.36], [0, 0.68]), ...arc(0.31, 0.68, 0.31, 0.32, 180, -106).slice(1)];
/** The strokes of each digit, in the order a pen would draw them. */
const STROKES: Record<string, Pt[][]> = {
  "0": [arc(0.31, 0.5, 0.31, 0.5, -90, 270)],
  "1": [[[0.1, 0.2], [0.36, 0], [0.36, 1]]],
  "2": [[...arc(0.31, 0.3, 0.3, 0.3, -168, 45), [0, 1], [0.62, 1]]],
  "3": [arc(0.29, 0.25, 0.27, 0.25, -160, 66), arc(0.3, 0.73, 0.32, 0.27, -66, 160)],
  "4": [[[0.46, 0], [0, 0.7], [0.62, 0.7]], [[0.46, 0.27], [0.46, 0.56]], [[0.46, 0.84], [0.46, 1]]],
  "5": [[[0.56, 0], [0.08, 0], [0.04, 0.42], ...arc(0.29, 0.68, 0.33, 0.32, -118, 145)]],
  "6": [SIX],
  "7": [[[0, 0], [0.62, 0], [0.2, 1]]],
  "8": [arc(0.31, 0.2, 0.24, 0.2, 90, 450), arc(0.31, 0.765, 0.31, 0.235, -90, 270)],
  "9": [SIX.map(([x, y]): Pt => [WIDE - x, 1 - y])],
};
const far = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const long = (p: Pt[]) => p.reduce((n, x, i) => (i ? n + far(p[i - 1], x) : 0), 0);
/** The same line, a little to one side of itself. Corners stay corners. */
function beside(p: Pt[], by: number): Pt[] {
  const closed = far(p[0], p.at(-1)!) < 1e-6, n = p.length, way = (a: Pt, b: Pt): Pt => { const d = far(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
  return p.map((x, i) => {
    const a = i ? way(p[i - 1], x) : closed ? way(p[n - 2], x) : null, b = i < n - 1 ? way(x, p[i + 1]) : closed ? way(x, p[1]) : null, u = a ?? b!, v = b ?? a!;
    const nx = -(u[1] + v[1]), ny = u[0] + v[0], len = Math.hypot(nx, ny) || 1, turn = Math.max(0.35, (nx * -u[1] + ny * u[0]) / len);
    return [x[0] + (nx / len) * (by / turn), x[1] + (ny / len) * (by / turn)];
  });
}
/** `n` points spread evenly along a line, with how far along each one is. */
function along(p: Pt[], n: number): { x: number; y: number; t: number }[] {
  const all = long(p), closed = far(p[0], p.at(-1)!) < 1e-6, out: { x: number; y: number; t: number }[] = [];
  for (let k = 0, i = 1, gone = 0; k < n; k++) {
    const t = closed ? k / n : n === 1 ? 0.5 : k / (n - 1), want = t * all;
    while (i < p.length - 1 && gone + far(p[i - 1], p[i]) < want) { gone += far(p[i - 1], p[i]); i++; }
    const f = Math.min(1, (want - gone) / (far(p[i - 1], p[i]) || 1));
    out.push({ x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f, t });
  }
  return out;
}

/**
 * A number written with exactly `n` dots, two side by side along every stroke. They come in the
 * order a pen would draw them, so a year reads from January to December. `sky` is the share of the
 * height kept clear for fireworks, most of it above, and `foot` the room kept under it for words.
 */
export function asYear(text: string, n: number, w: number, h: number, ink: (i: number) => Ink, { sky = 0, foot = 0, most = 220 }: { sky?: number; foot?: number; most?: number } = {}): Look[] {
  const digits = [...text].map((c) => STROKES[c] ?? []), wide = digits.length * WIDE + (digits.length - 1) * GAP, centre = digits.flat().reduce((a, s) => a + long(s), 0);
  const d = (2 * centre) / n, S = Math.min((w - 12) / (wide + d * 2), (h * (1 - sky) - 8) / (1 + d), most), x0 = (w - wide * S) / 2, y0 = Math.min(h - S - foot, (h - S) * (sky ? 0.58 : 0.5));
  const lines = digits.flatMap((strokes, k) => strokes.flatMap((s, j) => [-1, 1].map((side) => ({ k, j, p: beside(s, (side * d) / 2) })))), counts = shareOut(lines.map((l) => long(l.p)), n);
  return lines.flatMap(({ k, j, p }, i) => along(p, counts[i]).map((s) => ({ ...s, k, j })))
    .sort((a, b) => a.k - b.k || a.j - b.j || a.t - b.t)
    .map((s, i) => ({ x: x0 + (s.x + s.k * (WIDE + GAP)) * S, y: y0 + s.y * S, r: d * S * 0.42, c: ink(i) }));
}

/** A burst standing still, for a picture that cannot move. */
export const asBurst = (cx: number, cy: number, R: number, ink: Ink, r: number): Look[] => [0.34, 0.67, 1].flatMap((f, k) => Array.from({ length: 8 + k * 4 }, (_, i) => { const a = ((i + (k % 2) / 2) / (8 + k * 4)) * Math.PI * 2; return { x: cx + Math.cos(a) * R * f, y: cy + Math.sin(a) * R * f, r: r * (1.15 - f * 0.45), c: ink }; }));

/** A name on a wish: letters of any script and what stands between them, so that no address can be written there. */
export const cleanName = (raw: string): string => raw.normalize("NFC").replace(/[^\p{L}\p{M} .'’-]/gu, "").replace(/\.(?=\S)/g, " ").replace(/\s+/g, " ").trim().slice(0, 24).trim();
/** The name after the # of a wish. It never leaves the reader's device, since a browser does not send that part. */
export function nameIn(hash: string): string { try { return cleanName(decodeURIComponent(hash.replace(/^#/, ""))); } catch { return ""; } }
