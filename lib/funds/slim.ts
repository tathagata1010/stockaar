// Every fund in one small file the browser can search and sort by itself. It is asked for
// only on the pages that need it, and the CDN answers.
import type { Book } from "./view";
import { costOf, isIndex, slugOf, trackOf } from "./view";
import { slug } from "./build";
import { KINDS } from "./kinds";
import type { Fund, KindId } from "./types";

type Row = [name: string, id: string | 0, kind: number, house: number, y1: number | null, y3: number | null, y5: number | null, y10: number | null, against5: number | null, cost: number | null, regular: number | null, size: number | null, risk: number, track: number];
export type SlimFile = { day: string; houses: string[]; tracks: [key: string, name: string][]; rows: Row[] };
export type Slim = { id: string; n: string; k: KindId; h: string; hs: string; y: [number | null, number | null, number | null, number | null]; b5: number | null; cost: number | null; regular: number | null; size: number | null; risk: number; track: string | null };

export function slimOf(book: Book): SlimFile {
  const houses = book.houses.map((h) => h.name), tracks = [...book.tracks.values()].filter((t) => t.funds.length > 1).map((t): [string, string] => [t.key, t.name]), at = new Map(tracks.map((t, i) => [t[0], i])), kinds = KINDS.map((k) => k.id), one = (v: number | null | undefined, p = 1) => (v === null || v === undefined ? null : Number(v.toFixed(p)));
  return { day: book.day, houses, tracks, rows: book.funds.map((f): Row => { const c = costOf(f); return [f.n, slug(f.n) === f.id ? 0 : f.id, kinds.indexOf(f.k), houses.indexOf(f.h), one(f.yd[0]), one(f.yd[1]), one(f.yd[2]), one(f.yd[3]), one(f.yb[2]), one(c, 2), f.d && f.r ? one(f.cr, 2) : null, one(f.size, 0), f.risk, isIndex(f) ? at.get(trackOf(f.b)?.key ?? "") ?? -1 : -1]; }) };
}
const none = (v: number | null | undefined) => v ?? null;
/** One fund in the shape lists use. */
export const asSlim = (f: Fund): Slim => ({ id: f.id, n: f.n, k: f.k, h: f.h, hs: slugOf(f.h), y: f.yd, b5: f.yb[2], cost: costOf(f), regular: f.d && f.r ? none(f.cr) : null, size: f.size, risk: f.risk, track: isIndex(f) ? trackOf(f.b)?.key ?? null : null });
export const widen = (file: SlimFile): Slim[] => file.rows.map((r) => ({ n: r[0], id: r[1] || slug(r[0]), k: KINDS[r[2]].id, h: file.houses[r[3]], hs: slugOf(file.houses[r[3]]), y: [r[4], r[5], r[6], r[7]], b5: r[8], cost: r[9], regular: r[10], size: r[11], risk: r[12], track: file.tracks[r[13]]?.[0] ?? null }));
