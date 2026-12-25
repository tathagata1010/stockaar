// The week in numbers, worked out from the shared snapshot. Used by the weekly page,
// its share card and anyone writing the weekly post.
import type { ScanRow, ScanResults } from "./scans";
import type { TechnicalSnapshot } from "./technical-universe";

const MIN_CAP = 5_000e7;
export type WeekMove = { s: string; n: string; r: number };
export type Week = {
  asOf: number;
  nifty: number | null;
  /** Share of stocks that rose over the week. */
  rose: number;
  above200: { now: number; before: number };
  up: WeekMove[];
  down: WeekMove[];
  sectors: { name: string; r: number }[];
  climbers: ScanRow[];
  /** Every company, largest first. */
  all: WeekMove[];
};

export function summariseWeek(snap: TechnicalSnapshot, results: ScanResults): Week {
  const rows = Object.values(results.rows).flatMap((row) => {
    const r = snap.rows[row.s]?.r1w;
    return typeof r === "number" ? [{ row, r }] : [];
  });
  // Very small companies would fill both lists with moves nobody could trade.
  const sizable = rows.filter(({ row }) => (row.mc ?? 0) >= MIN_CAP).sort((a, b) => b.r - a.r);
  const pick = (list: typeof sizable) => list.slice(0, 5).map(({ row, r }) => ({ s: row.s, n: row.n, r }));
  const bySector = new Map<string, number[]>();
  for (const { row, r } of rows) if (row.sec !== "Other") bySector.set(row.sec, [...(bySector.get(row.sec) ?? []), r]);
  const h = snap.history;
  const share = (p: (typeof h)[number] | undefined) => (p?.n ? Math.round((p.above200 / p.n) * 100) : 0);
  return {
    all: [...rows].sort((a, b) => (b.row.mc ?? 0) - (a.row.mc ?? 0)).map(({ row, r }) => ({ s: row.s, n: row.n, r })),
    asOf: snap.asOf,
    nifty: snap.nifty.r1w,
    rose: rows.length ? Math.round((rows.filter((x) => x.r > 0).length / rows.length) * 100) : 0,
    above200: { now: share(h[h.length - 1]), before: share(h[h.length - 2]) },
    up: pick(sizable),
    down: pick([...sizable].reverse()),
    sectors: [...bySector].filter(([, v]) => v.length >= 5).map(([name, v]) => ({ name, r: v.reduce((s, x) => s + x, 0) / v.length })).sort((a, b) => b.r - a.r),
    climbers: sizable.map(({ row }) => row).filter((r) => r.sd !== null && (r.st ?? 0) >= 50).sort((a, b) => b.sd! - a.sd!).slice(0, 8),
  };
}

/** Two sentences fit for a post, with nothing in them that is not a number on the page. */
export function weekHeadline(w: Week): string {
  const index = w.nifty === null ? "The Nifty's move is not available" : `The Nifty ${w.nifty >= 0 ? "rose" : "fell"} ${Math.abs(w.nifty).toFixed(1)}%`;
  const spread = w.nifty !== null && w.nifty > 0 && w.rose < 45 ? ", but most stocks fell" : w.nifty !== null && w.nifty < 0 && w.rose > 55 ? ", but most stocks rose" : "";
  return `${index} this week${spread}. ${w.rose}% of stocks went up.`;
}
