import { everyone, gathered, type Field } from "./field";
import type { ScanData } from "./scan-data";

/** The questions, in the order the picture asks them. Each is one of the scans, so its rule is a page away. */
const ASKS = [
  { id: "quality-low-debt", ask: "good companies with little debt", label: "Earns well, owes little", says: "earn well and owe little" },
  { id: "quality-on-a-dip", ask: "acche stocks jo gir gaye hain", label: "Strong, but fallen", says: "are strong companies whose price has dropped" },
  { id: "fresh-52-week-highs", ask: "stocks at a one-year high", label: "At a one-year high", says: "just set a one-year high" },
  { id: "targets-raised", ask: "किसने अपना लक्ष्य बढ़ाया?", label: "Raised their targets", says: "raised a target on their latest call" },
  { id: "promoters-buying", ask: "owners buying their own shares", label: "Owners are buying", says: "have promoters buying more of their own company" },
];

let last: { of: ScanData; field: Field | null } | null = null;

/** Every company with a price, largest first, and who passes each question. Laid out once per snapshot. */
export function fieldOf(data: ScanData): Field | null {
  if (last?.of !== data) last = { of: data, field: build(data) };
  return last.field;
}

function build({ results }: ScanData): Field | null {
  const rows = Object.values(results.rows).filter((r) => r.mc && r.d !== null).sort((a, b) => b.mc! - a.mc!);
  if (rows.length < 100) return null;
  const all = Object.values(results.rows), at = new Map(rows.map((r, i) => [r.s, i])), worth = rows.map((r) => r.mc! / rows[0].mc!);
  return {
    symbols: rows.map((r) => r.s),
    names: rows.map((r) => r.n),
    move: rows.map((r) => Math.round(r.d! * 10)),
    at: everyone(worth),
    // Counted before rounding, and over everyone, so that this agrees with the market strip below it.
    rose: all.filter((r) => (r.d ?? 0) > 0).length,
    fell: all.filter((r) => (r.d ?? 0) < 0).length,
    asks: ASKS.flatMap((a) => {
      const hits = (results.byScan[a.id] ?? []).flatMap((s) => at.get(s) ?? []).sort((x, y) => x - y);
      return hits.length < 3 ? [] : [{ ...a, href: `/scans/${a.id}`, hits, at: gathered(hits.map((i) => worth[i])) }];
    }),
  };
}
