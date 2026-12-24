// Which stocks are in each NSE index, from NSE's own lists. Indices change twice a year, so
// the lists ship with the app: npm run days -- --lists reads them again.
import seed from "./index-members-seed.json";
import type { IndexFile } from "./index-days";

const MEMBERS = seed as Record<string, string[]>;
export const membersOf = (slug: string): string[] => MEMBERS[slug] ?? [];

/** The indices a stock belongs to, broad ones first, then its sector and themes. */
export function indicesOf(symbol: string, file: IndexFile): { slug: string; name: string; group: string }[] {
  const order = ["Main", "Sectors", "Themes"];
  return Object.entries(MEMBERS).flatMap(([slug, list]) => {
    const row = file.rows[slug];
    return row && list.includes(symbol) ? [{ slug, name: row.n, group: row.g as string, size: list.length }] : [];
  }).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.size - b.size).map(({ size: _, ...i }) => i);
}
