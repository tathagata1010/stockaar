export type Box = { x: number; y: number; w: number; h: number };

/** Squarified treemap: areas proportional to value, boxes kept as close to square as possible. */
export function treemap<T>(items: T[], value: (t: T) => number, box: Box): { item: T; box: Box }[] {
  const sorted = items.filter((i) => value(i) > 0).sort((a, b) => value(b) - value(a));
  const total = sorted.reduce((s, i) => s + value(i), 0);
  if (!total || box.w <= 0 || box.h <= 0) return [];
  const scale = (box.w * box.h) / total;
  const out: { item: T; box: Box }[] = [];
  let { x, y, w, h } = box;
  let row: { item: T; area: number }[] = [];
  const worst = (areas: number[], side: number) => {
    const sum = areas.reduce((s, a) => s + a, 0);
    return Math.max((side * side * Math.max(...areas)) / (sum * sum), (sum * sum) / (side * side * Math.min(...areas)));
  };
  const place = () => {
    const sum = row.reduce((s, r) => s + r.area, 0);
    if (w >= h) {
      const cw = sum / h;
      let cy = y;
      for (const r of row) { const ch = r.area / cw; out.push({ item: r.item, box: { x, y: cy, w: cw, h: ch } }); cy += ch; }
      x += cw; w -= cw;
    } else {
      const ch = sum / w;
      let cx = x;
      for (const r of row) { const cw = r.area / ch; out.push({ item: r.item, box: { x: cx, y, w: cw, h: ch } }); cx += cw; }
      y += ch; h -= ch;
    }
    row = [];
  };
  for (const item of sorted) {
    const next = { item, area: value(item) * scale };
    const side = Math.min(w, h);
    const areas = row.map((r) => r.area);
    if (row.length && worst([...areas, next.area], side) > worst(areas, side)) place();
    row.push(next);
  }
  if (row.length) place();
  return out;
}
