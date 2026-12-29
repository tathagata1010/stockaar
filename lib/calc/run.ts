// From what was typed to an answer, and from there to an address that opens the same sum.
import type { Answer, Calc, Field, Given, Values } from "./types";

const words = (f: Field) => f.kind === "choice" || f.kind === "flows" || f.kind === "date";
export const startOf = (calc: Calc): Values => Object.fromEntries(calc.fields.map((f) => [f.id, String(f.start)]));
/** Anything outside its limits is brought to the nearest one, so no sum runs away. Amounts have no upper limit but good sense. */
function clean(f: Field, raw: string | undefined): string | number {
  if (words(f)) { const v = raw || String(f.start); return f.kind === "choice" && !f.options.some(([o]) => o === v) ? f.start : v; }
  const g = f as Extract<Field, { min: number }>, v = Number(raw);
  if (raw === undefined || raw.trim() === "" || !Number.isFinite(v)) return Math.max(0, g.min);
  return Math.max(g.min, Math.min(g.kind === "money" ? 1e11 : g.max, v));
}
export function given(calc: Calc, values: Values): Given {
  const held = Object.fromEntries(calc.fields.map((f) => [f.id, clean(f, values[f.id])]));
  return { n: (id) => Number(held[id] ?? 0), c: (id) => String(held[id] ?? "") };
}
export function answer(calc: Calc, values: Values): Answer | { error: string } {
  const r = calc.work(given(calc, values));
  if ("error" in r) return r;
  // An empty amount can leave a sum with nothing to divide by.
  const words = [r.says, r.also ?? "", ...r.lines.map((l) => l.value)].join(" "), figures = [r.main.value, ...(r.parts ?? []).map((p) => p.value), ...(r.years?.rows ?? []).flatMap((y) => [y.a, y.b])];
  return /NaN|∞/.test(words) || !figures.every(Number.isFinite) ? { error: "Enter an amount above zero." } : r;
}
/** What was typed is above or below what the field takes. */
export function outOf(f: Field, raw: string): string | null {
  if (words(f) || raw.trim() === "") return null;
  const g = f as Extract<Field, { min: number }>, v = Number(raw), most = g.kind === "money" ? 1e11 : g.max;
  return !Number.isFinite(v) ? "Enter a number" : v < g.min ? `At least ${g.min.toLocaleString("en-IN")}` : v > most ? `At most ${most.toLocaleString("en-IN")}` : null;
}

/** Only what differs from the start, so a plain page has a plain address. */
export function toQuery(calc: Calc, values: Values): string {
  const q = new URLSearchParams();
  for (const f of calc.fields) if (values[f.id] !== undefined && values[f.id] !== String(f.start)) q.set(f.id, values[f.id]);
  return q.toString();
}
export function fromQuery(calc: Calc, query: URLSearchParams): Values {
  const v = startOf(calc);
  for (const f of calc.fields) { const raw = query.get(f.id); if (raw !== null && raw.length < 600 && (words(f) ? String(clean(f, raw)) === raw : outOf(f, raw) === null && raw.trim() !== "")) v[f.id] = raw; }
  return v;
}
