// What can be made of someone's own history: how their companies did since, the round they
// usually make, and tools already filled in for them. Worked out in their browser.
import { compareHref } from "./compare-link";
import { NEXT, type FeatureId } from "./journeys";
import { placeOf, type Facts, type Lean } from "./taste";
import { dayOf, type You } from "./you";

const DAY = 86_400_000;

/** The ones they come back to most. */
export const mostOpened = (you: You, f: Facts): string[] =>
  Object.entries(you.c).filter(([s]) => placeOf(f, s) >= 0 && !you.no.includes(s)).sort((a, b) => b[1].n - a[1].n || b[1].s - a[1].s || b[1].at - a[1].at).map(([s]) => s);

export type Since = { s: string; i: number; from: string; opens: number; /** Percent since the first look, splits allowed for. */ move: number | null; /** What came out since the last look. */ news: "results" | "call" | null };
/** Each company beside what it cost when they first looked. */
export function sinceOf(f: Facts, you: You, price: (s: string) => number | undefined, now: number): { rows: Since[]; up: number; typical: number | null; nifty: number | null } {
  const today = dayOf(now);
  const rows = Object.entries(you.c).flatMap(([s, x]): Since[] => {
    const i = placeOf(f, s), from = dayOf(x.t0);
    if (i < 0) return [];
    const p = price(s) ?? f.p[i], times = (f.splits[s] ?? []).reduce((n, [day, t]) => (day > from ? n * t : n), 1);
    const newer = (a: string | null, b?: string) => !!a && !!b && a > b;
    // On the day itself there is nothing to compare yet.
    return [{ s, i, from, opens: x.n, move: from < today && p && x.p0 ? (p * times / x.p0 - 1) * 100 : null, news: newer(f.k[i], x.k) ? "call" : newer(f.q[i], x.q) ? "results" : null }];
  }).sort((a, b) => Number(b.move !== null) - Number(a.move !== null) || Math.abs(b.move ?? 0) - Math.abs(a.move ?? 0) || b.opens - a.opens);
  const moved = rows.filter((r) => r.move !== null), sorted = moved.map((r) => r.move!).sort((a, b) => a - b), level = (day: string) => f.nifty.closes[f.nifty.days.findLastIndex((d) => d <= day)];
  // The Nifty over the same days, one stretch for each company.
  const beside = moved.flatMap((r) => { const a = level(r.from), b = f.nifty.closes.at(-1); return a && b ? [(b / a - 1) * 100] : []; }).sort((a, b) => a - b);
  const middle = (v: number[]) => (v.length ? (v[Math.floor((v.length - 1) / 2)] + v[Math.ceil((v.length - 1) / 2)]) / 2 : null);
  return { rows, up: moved.filter((r) => r.move! > 0).length, typical: middle(sorted), nifty: beside.length === moved.length ? middle(beside) : null };
}

/** `yours` is a tool they came to on two days or more; the rest follow from it. */
export type Stop = { id: FeatureId; yours: boolean; days: number };
const NOT_A_STOP = new Set<FeatureId>(["you", "stock"]);
/** The way they usually go round, in their own order, filled up with what goes well with it. */
export function roundOf(path: You["path"], size = 4): Stop[] {
  const at = new Map<FeatureId, number[]>();
  for (const [, tools] of path.slice(-21)) { const t = tools.filter((x) => !NOT_A_STOP.has(x)); t.forEach((id, i) => at.set(id, [...(at.get(id) ?? []), (i + 0.5) / t.length])); }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const stops: Stop[] = [...at].filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length).slice(0, size).sort((a, b) => mean(a[1]) - mean(b[1])).map(([id, v]) => ({ id, yours: true, days: v.length }));
  const follow: FeatureId[] = [...stops.flatMap((s) => NEXT[s.id as keyof typeof NEXT]?.map((x) => x.to) ?? []).reverse(), "market", "results", "scans", "concalls"];
  for (const id of follow) { if (stops.length >= size) break; if (!NOT_A_STOP.has(id) && !stops.some((s) => s.id === id)) stops.push({ id, yours: false, days: at.get(id)?.length ?? 0 }); }
  return stops;
}
/** Where their round goes after this page, once they have one of their own. Null when all of it is done today. */
export function nextStop(path: You["path"], here: FeatureId | undefined, now: number): FeatureId | null {
  const mine = roundOf(path).filter((s) => s.yours).map((s) => s.id), at = here ? mine.indexOf(here) : -1, done = doneToday(path, now);
  return at < 0 || mine.length < 2 ? null : [...mine.slice(at + 1), ...mine.slice(0, at)].find((id) => !done.includes(id)) ?? null;
}
export const doneToday = (path: You["path"], now: number): FeatureId[] => (path.at(-1)?.[0] === dayOf(now) ? path.at(-1)![1] : []);
/** Weekdays in a row with a visit. A weekend off does not end it, and today is still open. */
export function runOfDays(path: You["path"], now: number): number {
  const came = new Set(path.map(([d]) => d));
  let n = 0;
  for (let t = now, first = true; ; t -= DAY, first = false) {
    const day = dayOf(t), wd = new Date(`${day}T00:00:00Z`).getUTCDay();
    if (came.has(day)) n++; else if (!first && wd !== 0 && wd !== 6) return n;
    if (now - t > 60 * DAY) return n;
  }
}

/** The sections of a company's page they read longest, first. */
export const readsMost = (you: You): string[] => Object.entries(you.read).filter(([, s]) => s >= 20).sort((a, b) => b[1] - a[1]).map(([id]) => id);
export type Figure = "pe" | "ey" | "rc" | "de" | "dy" | "mc" | "y";
const FIGURE: Record<string, Figure> = { price: "y", financials: "ey", outlook: "ey", value: "pe", checks: "rc", peers: "rc", shareholding: "mc", about: "dy" };
/** Which two figures to show beside a company: the ones behind the sections they read. */
export function figuresFor(you: You): Figure[] {
  return [...new Set([...readsMost(you).flatMap((id) => FIGURE[id] ?? []), "pe" as const, "ey" as const])].slice(0, 2);
}

export type Idea = { id: FeatureId; title: string; why: string; href: string; faces: string[] };
/** Tools already filled in with their own companies. */
export function ideasOf(f: Facts, you: You, taste: Lean[]): Idea[] {
  const top = mostOpened(you, f), name = (s: string) => f.n[placeOf(f, s)], sec = (s: string) => f.secs[f.c[placeOf(f, s)]], out: Idea[] = [];
  const pair = top.slice(0, 12).flatMap((a, i) => top.slice(i + 1, 12).filter((b) => sec(b) === sec(a)).map((b) => [a, b]))[0];
  if (pair) out.push({ id: "compare", title: `${name(pair[0])} or ${name(pair[1])}?`, why: `The two you open most in ${sec(pair[0])}, line by line`, href: compareHref(pair[0], pair[1]), faces: pair });
  if (top.length >= 4) out.push({ id: "basket", title: `Your ${top.slice(0, 5).length} most opened, as one basket`, why: "A year of them together, beside the Nifty", href: `/tools/basket?s=${top.slice(0, 5).map(encodeURIComponent).join(",")}`, faces: top.slice(0, 5) });
  const far = top.find((s) => sec(s) !== sec(top[0]));
  if (far) out.push({ id: "dots", title: `What ties ${name(top[0])} to ${name(far)}?`, why: "Two you open, one line between them", href: `/dots?s=${encodeURIComponent(top[0])}&to=${encodeURIComponent(far)}`, faces: [top[0], far] });
  const lean = taste.find((t) => t.group === "sector")?.v ?? (top[0] && sec(top[0]));
  if (lean) { const rest = f.s.filter((s, i) => f.secs[f.c[i]] === lean && !you.c[s]); if (rest.length > 2) out.push({ id: "map", title: `${rest.length} more companies in ${lean}`, why: "The sector you open most. These are new to you", href: `/sectors/${encodeURIComponent(lean)}`, faces: rest.slice(0, 3) }); }
  if (top[0]) out.push({ id: "returns", title: `What if you had bought ${name(top[0])}?`, why: "The company you open most, from any day you like", href: `/tools/returns?s=${encodeURIComponent(top[0])}`, faces: [top[0]] });
  return out.slice(0, 4);
}
/** A whole percent with its sign, and never "-0%". */
export const whole = (v: number) => { const n = Math.round(v); return `${n > 0 ? "+" : ""}${n === 0 ? 0 : n}%`; };
