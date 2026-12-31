// Sectors as a tug of war: how many of their companies rose and how many fell, over a day, a month and a year.
import { signed } from "./regroup";
import type { ScanRow } from "./scans";

export type Tug = {
  spans: { id: string; label: string; says: string; /** A large move over this time, in percent. */ big: number }[];
  sectors: { name: string; /** Average move over each span. */ avg: number[] }[];
  rows: { s: string; n: string; /** Its sector. */ k: number; v: (number | null)[] }[];
};
const SPANS: { id: string; label: string; when: string; big: number; of: (r: ScanRow) => number | null }[] = [
  // An unadjusted split looks like a fall of half in a day.
  { id: "day", label: "Day", when: "in the last session", big: 3, of: (r) => (r.d !== null && Math.abs(r.d) <= 45 ? r.d : null) },
  { id: "month", label: "Month", when: "over a month", big: 12, of: (r) => r.r1m },
  { id: "year", label: "Year", when: "over a year", big: 40, of: (r) => r.r1y },
];

export function tugOf(all: ScanRow[], least = 4): Tug | null {
  const by = new Map<string, ScanRow[]>();
  for (const r of all) by.set(r.sec, [...(by.get(r.sec) ?? []), r]);
  const names = [...by].filter(([, l]) => l.length >= least).sort((a, b) => b[1].length - a[1].length).map(([n]) => n);
  if (names.length < 5) return null;
  const mean = (l: (number | null)[]) => { const v = l.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
  const sectors = names.map((name) => ({ name, avg: SPANS.map((s) => mean(by.get(name)!.map(s.of))) }));
  return {
    sectors,
    rows: names.flatMap((name, k) => by.get(name)!.map((r) => ({ s: r.s, n: r.n, k, v: SPANS.map((s) => { const v = s.of(r); return v === null ? null : Number(v.toFixed(2)); }) }))),
    spans: SPANS.map((s, i) => {
      const line = [...sectors].filter((x) => x.name !== "Other").sort((a, b) => b.avg[i] - a.avg[i]), up = line.filter((x) => x.avg[i] > 0).length, best = line[0], worst = line.at(-1)!;
      const count = up === 0 ? `Every sector fell ${s.when}` : up === line.length ? `Every sector rose ${s.when}` : `${up} of ${line.length} sectors rose ${s.when}`;
      return { id: s.id, label: s.label, big: s.big, says: `${count}. ${best.name} ${up === 0 ? "fell least" : up === line.length ? "rose most" : "did best"}, ${signed(best.avg[i])}, and ${worst.name} ${up === 0 ? "most" : up === line.length ? "least" : "worst"}, ${signed(worst.avg[i])}.` };
    }),
  };
}
