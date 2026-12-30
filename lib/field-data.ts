import { everyone, gathered, grouped, type Field } from "./field";
import { everyoneOf, tellingOf, type Known } from "./field-facts";
import type { ScanData } from "./scan-data";
import type { ScanRow } from "./scans";

/** What the words about a group read from each company. */
export const knownOf = (r: ScanRow): Known => ({ sec: r.sec, d: r.d, hi: r.hi, r3m: r.r3m, pe: r.pe, roe: r.roe });

/** The questions. Each is one of the scans, so its rule is a page away. The one with the most surprising answer today is asked first. */
export const ASKS: { id: string; ask: string; label: string; says: string; fallen?: boolean }[] = [
  { id: "quality-low-debt", ask: "good companies with little debt", label: "Earns well, owes little", says: "earn well and owe little" },
  { id: "quality-on-a-dip", ask: "acche stocks jo gir gaye hain", label: "Strong, but fallen", says: "are strong but have fallen", fallen: true },
  { id: "fresh-52-week-highs", ask: "stocks at a one-year high", label: "At a one-year high", says: "just set a one-year high" },
  { id: "targets-raised", ask: "किसने अपना लक्ष्य बढ़ाया?", label: "Raised their targets", says: "raised a target on their latest call" },
  { id: "promoters-buying", ask: "owners buying their own shares", label: "Owners are buying", says: "have promoters buying more shares" },
];

let last: { of: ScanData; field: Field | null } | null = null;

/** Every company, largest first, and who passes each question. Laid out once per snapshot. */
export function fieldOf(data: ScanData): Field | null {
  if (last?.of !== data) last = { of: data, field: build(data) };
  return last.field;
}

function build({ results, snap }: ScanData): Field | null {
  const rows = Object.values(results.rows).sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0)), sized = rows.filter((r) => r.mc), largest = rows[0]?.mc;
  if (!largest || sized.length < 100) return null;
  // Without the day's prices it is still everyone, by size. It then says nothing about who rose.
  const all = Object.values(results.rows), at = new Map(rows.map((r, i) => [r.s, i])), worth = rows.map((r) => (r.mc || sized.at(-1)!.mc!) / largest); // one whose size is not known is drawn smallest
  const known = rows.map(knownOf), told = rows.filter((r) => r.d !== null).length >= rows.length * 0.8;
  const kinds = [...new Set(rows.map((r) => r.sec))];
  return {
    symbols: rows.map((r) => r.s),
    kinds,
    kind: rows.map((r) => kinds.indexOf(r.sec)),
    names: rows.map((r) => r.n),
    move: rows.map((r) => Math.round((r.d ?? 0) * 10)),
    quiet: rows.flatMap((r, i) => (r.d === null ? [i] : [])),
    at: everyone(worth),
    // Counted before rounding, and over everyone, so that this agrees with the market strip below it.
    rose: told ? all.filter((r) => (r.d ?? 0) > 0).length : 0,
    fell: told ? all.filter((r) => (r.d ?? 0) < 0).length : 0,
    whole: everyoneOf(told ? all.filter((r) => r.d !== null) : all),
    asks: ASKS.flatMap(({ fallen, ...a }) => {
      const hits = (results.byScan[a.id] ?? []).flatMap((s) => at.get(s) ?? []).sort((x, y) => x - y), size = hits.map((i) => worth[i]);
      if (hits.length < 3) return [];
      const { pull, sector, ...told } = tellingOf(hits.map((i) => known[i]), known, { fallen, past: snap.record?.scans[a.id], any: snap.record?.any });
      return [{ pull, ask: { ...a, ...told, href: `/scans/${a.id}`, hits, ...(grouped(size, hits.map((i) => rows[i].sec), sector) ?? { at: gathered(size) }) } }];
    }).sort((a, b) => b.pull - a.pull).map((x) => x.ask),
  };
}
