// Funds that trade like shares. Several track the same index, so the useful questions are
// which of them can be sold easily and which has stayed closest to what it tracks.
import list from "./etfs-seed.json";
import { indexName, indexSlug, yearAgo } from "./index-days";
import type { StockDays } from "./stock-days";
import { seriesOf } from "./stock-days";

export type EtfKind = "Shares" | "Gold and silver" | "Bonds and cash" | "Abroad";
export type Etf = {
  /** Symbol. */
  s: string;
  /** What it tracks, in NSE's words. */
  t: string;
  k: EtfKind;
  /** Year it was listed. */
  y: number;
};
export const ETFS = list as Etf[];

/** NSE's list of ETFs, a CSV. */
export function readEtfList(text: string): Etf[] {
  const lines = text.split(/\r?\n/).slice(1);
  return lines.flatMap((line) => {
    // Only the last four columns are needed, and none of those holds a comma.
    const c = line.split(",").map((x) => x.trim());
    if (c.length < 9) return [];
    const kind = c.at(-2)!.toUpperCase(), key = c.at(-1)!;
    const year = Number(/-(\d\d)$/.exec(c.find((x) => /^\d\d-[A-Za-z]{3}-\d\d$/.test(x)) ?? "")?.[1]);
    const k: EtfKind = /COMMODITY/.test(kind) ? "Gold and silver" : /DEBT|HYBRID/.test(kind) ? "Bonds and cash" : /GLOBAL/.test(kind) ? "Abroad" : "Shares";
    const t = /^gold$/i.test(key) ? "Gold" : /^silver$/i.test(key) ? "Silver" : /overnight/i.test(key) ? "Overnight and liquid" : /gsecs/i.test(key) ? "Government bonds" : /^global/i.test(key) ? "Shares abroad" : /^nifty/i.test(key) ? indexName(key) : key;
    return [{ s: c[0], t, k, y: Number.isFinite(year) ? 2000 + year : 0 }];
  });
}

/** Under ₹10 lakh traded on a usual day, a seller may have to accept a worse price. In ₹ lakh. */
export const THIN = 10;
export const EASY = 500;

export type EtfRow = Etf & {
  price: number; day: number | null; m1: number | null; m3: number | null; y1: number | null;
  /** Money traded on a usual day, in ₹ lakh: the middle of the last 20 sessions. */
  usual: number;
  /** One-year return less that of the index it tracks, in points. Null when the index is not one of NSE's. */
  gap: number | null;
  /** Slug of the index, when we have a page for it. */
  index: string | null;
  spark: number[];
};

/** `indexYear` gives an index's one-year return by slug, for the ones we follow. */
export function etfRows(file: StockDays, indexYear: (slug: string) => number | null, etfs: Etf[] = ETFS): EtfRow[] {
  const year = yearAgo(file.days);
  return etfs.flatMap((e) => {
    const s = seriesOf(file, e.s);
    const last = s.findLastIndex((d) => d.close !== null);
    // Not traded in the last ten sessions: a price that old says nothing.
    if (last < 0 || s.length - 1 - last > 10) return [];
    const since = (i: number) => { const from = s[i]?.close; return from ? (s[last].close! / from - 1) * 100 : null; };
    const back = (n: number) => since(last - n);
    const usual = s.slice(-20).map((d) => d.traded ?? 0).sort((a, b) => a - b)[10] ?? 0;
    const slug = indexSlug(e.t);
    const idx = indexYear(slug);
    const y1 = year >= 0 ? since(year) : null;
    const closes = s.map((d) => d.close).filter((v): v is number => v !== null);
    const step = Math.max(1, (closes.length - 1) / 39);
    return [{
      ...e, price: s[last].close!, day: back(1), m1: back(21), m3: back(63), y1, usual,
      gap: y1 !== null && idx !== null ? y1 - idx : null, index: idx !== null ? slug : null,
      spark: Array.from({ length: Math.min(40, closes.length) }, (_, i) => Number(closes[Math.round(i * step)].toPrecision(4))),
    }];
  }).sort((a, b) => b.usual - a.usual);
}
