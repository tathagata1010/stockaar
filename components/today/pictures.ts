// Where the dots of a card stand: while it waits for a guess, and once it is answered.
import type { Bar, Play } from "@/lib/deck";
import { asColumns, asGroups, asHive, asOrbits, type Look, type Picture, type Tag } from "@/lib/dots";

/** The dots fill from the left, column by column, so a finger drawn across fills them as it goes. */
export function asGrid(of: number, lit: number, w: number, h: number): Look[] {
  const down = of > 40 ? 5 : of > 12 ? 3 : 2, across = Math.ceil(of / down), step = Math.min((w - 8) / across, (h - 8) / down, 34), x0 = (w - step * across) / 2, y0 = (h + step * down) / 2;
  return Array.from({ length: of }, (_, i) => ({ x: x0 + (Math.floor(i / down) + 0.5) * step, y: y0 - ((i % down) + 0.5) * step, r: step * (i < lit ? 0.43 : 0.3), c: i < lit ? "mark" : "soft" }));
}
/** The dot under a finger, as a count from the left. */
export function countAt(of: number, x: number, w: number, h: number): number {
  const down = of > 40 ? 5 : of > 12 ? 3 : 2, across = Math.ceil(of / down), step = Math.min((w - 8) / across, (h - 8) / down, 34), x0 = (w - step * across) / 2;
  return Math.max(0, Math.min(of, Math.round(((x - x0) / (step * across)) * of)));
}

function columns(bars: Bar[], w: number, h: number): Picture {
  const c = asColumns(bars.map((b) => b.n), w, h, { inks: (k) => bars[k].ink, top: 26, foot: 44, most: 9, fill: 0.5 });
  const tags: Tag[] = bars.flatMap((b, i): Tag[] => [{ x: c.columns[i].x, y: c.columns[i].top - 6, at: "above", big: b.big, wide: c.columns[i].wide - 8 }, { x: c.columns[i].x, y: c.floor + 6, at: "below", big: "", small: b.small, wide: c.columns[i].wide - 8 }]);
  return { looks: c.looks, tags };
}
export function answered(play: Play, w: number, h: number): Picture {
  if (play.kind === "share") {
    const { of, truth, yes, no } = play;
    return truth === 0 || truth === of ? { looks: asGrid(of, truth, w, h), tags: [] } : asGroups([{ n: truth, big: String(truth), small: yes, ink: "mark" }, { n: of - truth, big: String(of - truth), small: no, ink: "soft" }], w, h);
  }
  const bars = play.bars ?? [];
  if (!bars.length) return { looks: asOrbits([{ n: 72, ink: "d1" }], w, h, 1, { core: 36, words: 0 }).looks, tags: [] };
  return bars.reduce((s, b) => s + b.n, 0) === 100 ? asGroups(bars, w, h) : columns(bars, w, h);
}
export const waiting = (play: Play, guess: number, w: number, h: number): Look[] => (play.kind === "share" ? asGrid(play.of, guess, w, h) : asHive(play.kind === "pick" ? play.bars.reduce((s, b) => s + b.n, 0) : 72, w, h));
