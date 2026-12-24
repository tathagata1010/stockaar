import type { ScanResults, ScanRow } from "./scans";
import type { TechnicalSnapshot } from "./technical-universe";
import type { Theme } from "./themes";

/** One group's figures. `theme` is whatever was asked about, so lists keep their names. */
export type ThemeStats<T = Theme> = {
  theme: T;
  rows: ScanRow[];
  r1m: number | null; r3m: number | null; r1y: number | null;
  /** Share of its companies in a rising trend. */
  rising: number;
  strength: number | null;
};

const mean = (v: (number | null)[]) => { const k = v.filter((x): x is number => x !== null); return k.length ? k.reduce((a, b) => a + b, 0) / k.length : null; };

/** Every company counts the same, so one giant cannot speak for the whole theme. */
export function themeStats<T extends Pick<Theme, "symbols">>(theme: T, results: ScanResults): ThemeStats<T> {
  const rows = theme.symbols.flatMap((s) => results.rows[s] ?? []);
  return {
    theme, rows,
    r1m: mean(rows.map((r) => r.r1m)), r3m: mean(rows.map((r) => r.r3m)), r1y: mean(rows.map((r) => r.r1y)),
    rising: rows.length ? Math.round((rows.filter((r) => r.stage === "rising").length / rows.length) * 100) : 0,
    strength: mean(rows.map((r) => r.st)),
  };
}

const YEAR_MS = 365 * 86_400_000;
export type ThemePoint = { t: number; theme: number; nifty: number };

/** What ₹100 spread equally over the theme a year ago became, beside ₹100 in the Nifty. */
export function themeHistory(rows: ScanRow[], snap: TechnicalSnapshot): ThemePoint[] {
  // Companies listed within the year have no starting price, so they are left out of the line.
  const lines = rows.filter((r) => r.r1y !== null && r.sp.length >= 30).map((r) => r.sp);
  const index = snap.history.filter((p) => p.t >= snap.asOf - YEAR_MS - 14 * 86_400_000);
  if (!lines.length || index.length < 10) return [];
  const start = index[0].t;
  const end = index[index.length - 1].t;
  return index.map((p) => {
    const at = (p.t - start) / (end - start);
    const theme = lines.reduce((sum, l) => sum + (between(l, at) / l[0]) * 100, 0) / lines.length;
    return { t: p.t, theme: Number(theme.toFixed(1)), nifty: Number(((p.nifty / index[0].nifty) * 100).toFixed(1)) };
  });
}

function between(line: number[], at: number): number {
  const x = at * (line.length - 1);
  const i = Math.min(line.length - 2, Math.floor(x));
  return line[i] + (line[i + 1] - line[i]) * (x - i);
}
