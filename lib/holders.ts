// The people who hold the most companies, and how those companies have done. It says nothing about what
// the holder made: the filings show what is held now, not when it was bought.
import type { Investor } from "./investors";
import type { ScanRow } from "./scans";

export type Holders = { spans: { id: string; label: string; says: string }[]; holders: { slug: string; name: string; held: { s: string; n: string; v: (number | null)[] }[]; /** How many are up over each span. */ up: number[] }[] };
const SPANS: { id: string; label: string; when: string; of: (r: ScanRow) => number | null }[] = [{ id: "month", label: "Month", when: "over a month", of: (r) => r.r1m }, { id: "year", label: "Year", when: "over a year", of: (r) => r.r1y }];

export function holdersOf(people: Investor[], rows: Record<string, ScanRow>, most = 6, least = 4): Holders | null {
  const holders = [...people].filter((p) => p.stakes.length >= least).sort((a, b) => b.stakes.length - a.stakes.length).slice(0, most).map((p) => {
    const held = p.stakes.map((s) => ({ s: s.symbol, n: s.name, v: SPANS.map((q) => { const v = rows[s.symbol] ? q.of(rows[s.symbol]) : null; return v === null ? null : Number(v.toFixed(1)); }) }));
    return { slug: p.slug, name: p.name, held, up: SPANS.map((_, i) => held.filter((h) => (h.v[i] ?? -1) > 0).length) };
  });
  if (holders.length < 3) return null;
  return {
    holders,
    spans: SPANS.map((q, i) => {
      const all = holders.reduce((t, h) => t + h.held.length, 0), up = holders.reduce((t, h) => t + h.up[i], 0), share = (h: (typeof holders)[number]) => h.up[i] / h.held.length, /* All of three says little, so the one named holds plenty. */ many = holders.filter((h) => h.held.length >= 8), best = (many.length ? many : holders).reduce((a, b) => (share(b) > share(a) ? b : a));
      return { id: q.id, label: q.label, says: `${best.up[i]} of the ${best.held.length} companies ${best.name} holds are up ${q.when}. Across all ${holders.length} here it is ${Math.round((up / all) * 100)} in every 100.` };
    }),
  };
}
