import { asColumns, asGroups, asLine, asLetter, asLists, asRank, asRing, type Ink, type Picture } from "@/lib/dots";
import { asFigure } from "@/lib/dot-type";
import { DOTS, type Scene } from "@/lib/story";

/** Where the dots of one scene stand on a stage of this size, and the words beside them. */
export function pictureOf(scene: Scene, w: number, h: number): Picture {
  if (scene.kind === "year") return asLine(scene.values, w, h, scene.marks, scene.began);
  if (scene.kind === "split") return asGroups(scene.parts, w, h);
  if (scene.kind === "list") return { looks: asLists(scene.rows, w, h), tags: [] };
  if (scene.kind === "rank") return asRank(scene.of, scene.at, w, h);
  if (scene.kind === "figure") return { looks: asFigure(scene.text, DOTS, w, h, scene.way, scene.ink), tags: [] };
  if (scene.kind === "letter") return { looks: asLetter(lit(scene.char), DOTS, w, h), tags: [] };
  if (scene.kind === "stacks") {
    const { looks, columns, floor } = asColumns(scene.stacks.map((s) => s.n), w, h, { inks: (k) => scene.stacks[k].ink ?? "d1", top: 34, foot: 30, most: 13 });
    return { looks, tags: columns.flatMap((c, i) => [{ x: c.x, y: c.top - 6, at: "above" as const, big: scene.stacks[i].value, wide: c.wide }, { x: c.x, y: floor + 6, at: "below" as const, big: "", small: scene.stacks[i].label, wide: c.wide }]) };
  }
  const ring = ringAt(w, h);
  return { looks: asRing(scene.answers.map((a): Ink => (a.good === true ? "up" : a.good === false ? "warn" : "soft")), DOTS, ring.x, ring.y, ring.R), tags: [] };
}
/** The ring sits above its answers on a narrow stage and beside them on a wide one. */
export function ringAt(w: number, h: number) {
  const wide = w >= 560, R = wide ? Math.min(110, h * 0.32) : h < 330 ? 32 : Math.min(62, h * 0.16);
  return { wide, R, x: wide ? R + 26 : w / 2, y: wide ? h / 2 : R + (h < 330 ? 6 : 10) };
}
/** The letter as a small grid of lit and empty squares, read off a canvas. */
function lit(char: string): boolean[][] {
  const n = 44, c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  c.width = c.height = n;
  if (!g) return [];
  g.font = `800 ${n}px Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(char, n / 2, n * 0.86);
  const d = g.getImageData(0, 0, n, n).data;
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => d[(y * n + x) * 4 + 3] > 120));
}
