import { ColumnSwarm, type SwarmColumn } from "@/components/anim/ColumnSwarm";

export type Reported = { s: string; n: string; /** Profit against a year ago, percent. */ e: number };
const STEPS: (SwarmColumn & { over: number; upTo: number })[] = [
  { label: "Halved or worse", over: -Infinity, upTo: -50, ink: "down" }, { label: "Down 20 to 50%", over: -50, upTo: -20, ink: "down", a: 0.75 }, { label: "Down up to 20%", over: -20, upTo: 0, ink: "down", a: 0.5 },
  { label: "Up to 20%", over: 0, upTo: 20, ink: "up", a: 0.5 }, { label: "Up 20 to 50%", over: 20, upTo: 50, ink: "up", a: 0.65 }, { label: "Up 50 to 100%", over: 50, upTo: 100, ink: "up", a: 0.82 }, { label: "More than doubled", over: 100, upTo: Infinity, ink: "up" },
];

/** Every company that has reported, dropping into the column its profit earned. The largest companies stand at the bottom. */
export function ResultsSwarm({ rows }: { rows: Reported[] }) {
  return <ColumnSwarm columns={STEPS.map(({ label, ink, a }) => ({ label, ink, a }))} hash="#financials" rows={rows.map((r) => ({ s: r.s, n: r.n, k: STEPS.findIndex((x) => r.e > x.over && r.e <= x.upTo), v: r.e > 1000 ? "Over 1,000%" : `${r.e > 0 ? "+" : ""}${r.e}%`, tone: r.e > 0 ? "up" : "down" }))} />;
}
