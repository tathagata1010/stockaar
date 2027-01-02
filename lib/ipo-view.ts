// What the IPO corner says, counted from the file of new listings. Only arithmetic and words
// here, so scripts/check-ipos.mts can hold every sentence against the figures.
import { isTradingDay } from "./constants";
import type { Look } from "./dots";
import { calledOff, type Board, type Issue, type IssueFile } from "./ipos";
import { slugOf } from "./utils";

export const DAY = 86_400_000, IST = 19_800_000;
/** Bids are taken from 10 in the morning until 5 in the afternoon. */
const OPENS_MIN = 600, CLOSES_MIN = 1020;
export const at = (day: string, minute = 0) => Date.parse(day) - IST + minute * 60_000;

/** Where an issue stands. Worked out when it is looked at, never stored: a stored "open" is wrong the day after. */
export type Stage = "soon" | "open" | "closed" | "listed";
export const stageOf = (i: Issue, now: number): Stage => (i.on ? "listed" : now < at(i.open, OPENS_MIN) ? "soon" : now < at(i.close, CLOSES_MIN) ? "open" : "closed");
/** The first day of trading, three working days after the last bid. The company can only be later. */
export function listsOn(i: Issue): string {
  let t = at(i.close, 720);
  for (let left = 3; left > 0; ) { t += DAY; if (isTradingDay(t)) left--; }
  return new Date(t + IST).toISOString().slice(0, 10);
}
export const today = (now: number) => new Date(now + IST).toISOString().slice(0, 10);

/** One listed company, with its gain or loss against the price people paid, in percent. */
export type Row = {
  s: string; n: string; /** Its own page is /ipos/<slug>. */ slug: string; b: Board; on: string; at: number; now: number;
  /** End of the first day, and now. */
  one: number; to: number;
  lot?: number; all?: number; small?: number; fresh?: number; sale?: number;
  /** What stands out about this one. */
  says: string;
};
export const pct = (v: number, from: number) => Math.round((v / from - 1) * 1000) / 10;
export type Listed = Issue & { on: string; at: number; now: number; first: [number, number] };
export const listed = (i: Issue): i is Listed => !!(i.on && i.at && i.now && i.first) && !calledOff(i);

const whole = (n: number) => Math.round(Math.abs(n)).toLocaleString("en-IN");
export const timesText = (t: number) => (t >= 9.95 ? String(Math.round(t)) : String(Math.round(t * 10) / 10));
const crore = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")} crore`;
/** A gain or a loss, with a decimal only where it matters. */
export const gain = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : whole(v)}%`;
/** The one thing worth saying about a listing: the first that is true, the rarest first. */
function sayFor(r: Omit<Row, "says">, asked: Issue["asked"], is: { best: boolean; worst: boolean; largest: boolean; fresh: boolean }, count: number): string {
  const { one, to, all } = r, up = to > 0, sum = (r.fresh ?? 0) + (r.sale ?? 0), since = up ? `Up ${whole(to)}% since.` : `Down ${whole(to)}% since.`, moved = Math.abs(to) >= 1;
  if (is.best) return `The best of the last ${count}. ₹100 put in at the start is ₹${whole(100 + to)} now.`;
  if (is.worst) return `The hardest fall of the last ${count}. ₹100 put in at the start is ₹${whole(100 + to)} now.`;
  if (is.largest) return `The largest issue of the year, at about ${crore(sum)}.${moved ? ` ${since}` : ""}`;
  if (one >= 20 && to < 0) return `Up ${whole(one)}% on its first day, and now below the price people paid.`;
  if (one < -1 && to >= 15) return `It fell on its first day. Those who held on are up ${whole(to)}%.`;
  if (all && all >= 50 && to < -5) return `Asked for ${timesText(all)} times over, and still down ${whole(to)}%.`;
  if (all && all < 3 && to >= 10) return all < 1.15 ? `Barely enough people wanted it. It is up ${whole(to)}% since.` : `Few wanted it, at ${timesText(all)} times. It is up ${whole(to)}% since.`;
  if (to >= 100) return `Money put in at the start has ${to >= 200 ? "tripled" : "doubled"}.`;
  if (to <= -30) return `${one > 5 ? `Up ${whole(one)}% on its first day.` : one < -5 ? `Down ${whole(one)}% on its first day already.` : "Hardly moved on its first day."} ₹100 put in is ₹${whole(100 + to)} now.`;
  if (one >= 5 && to - one >= 25) return `Most of the gain came after the first day. ${since}`;
  if (one >= 10 && up && to < one / 2) return "More than half of the first day's gain is gone.";
  if (asked?.big !== undefined && asked.big < 1.05 && moved && !is.fresh) return `Big funds asked for no more than their share. ${since}`;
  if (asked?.small !== undefined && asked.small < 1 && moved && !is.fresh) return `Small investors left some of their shares untaken. ${since}`;
  if (one < 0 && to < 0) return is.fresh ? "It ended its first day below the price people paid." : `Below its price from the first day. ₹100 is ₹${whole(100 + to)} now.`;
  if (r.sale && !r.fresh) return `All the money went to earlier owners, none to the company.${moved && !is.fresh ? ` ${since}` : ""}`;
  if (asked?.small && asked.small >= 40) return `Small investors asked for ${timesText(asked.small)} times their share.${moved && !is.fresh ? ` ${since}` : ""}`;
  if (all && all >= 100) return `Asked for ${timesText(all)} times over.${moved && !is.fresh ? ` ${since}` : ""}`;
  if (r.lot && moved) return `One lot cost ₹${whole(r.lot * r.at)} and is worth ₹${whole(r.lot * r.now)} now.`;
  return moved ? `₹100 put in at the start is ₹${whole(100 + to)} now.` : "Almost exactly where it started.";
}

export const LAST = 100;
/** The latest listings of a board, newest first. */
export function rowsOf(file: IssueFile, board: Board): Row[] {
  const plain = file.list.filter((i) => i.b === board).filter(listed).sort((a, b) => (a.on === b.on ? a.s.localeCompare(b.s) : a.on < b.on ? 1 : -1)).map((i) => ({
    s: i.s, n: i.n, slug: slugOf(i.n), b: i.b, on: i.on, at: i.at, now: i.now, one: pct(i.first[1], i.at), to: pct(i.now, i.at),
    ...(i.lot ? { lot: i.lot } : {}), ...(i.asked ? { all: i.asked.all } : {}), ...(i.asked?.small !== undefined ? { small: i.asked.small } : {}), ...(i.fresh ? { fresh: i.fresh } : {}), ...(i.sale ? { sale: i.sale } : {}),
  }));
  const top = plain.slice(0, LAST), far = (sign: number) => top.reduce((a, b) => (b.to * sign > a.to * sign ? b : a), top[0]), best = far(1), worst = far(-1), sum = (r: Omit<Row, "says">) => (r.fresh ?? 0) + (r.sale ?? 0), large = plain.reduce((a, b) => (sum(b) > sum(a) ? b : a), plain[0]);
  const asked = new Map(file.list.map((i) => [i.s + i.on, i.asked]));
  return plain.map((r) => ({ ...r, says: sayFor(r, asked.get(r.s + r.on), { best: r === best, worst: r === worst, largest: r === large && sum(r) > 0, fresh: r.on === file.day }, top.length) }));
}

export type Tally = { n: number; /** Above the price paid at the end of day one, and now. */ one: number; now: number; /** Worth less now than at the end of day one. */ slid: number };
export const tally = (rows: Pick<Row, "one" | "to">[]): Tally => ({ n: rows.length, one: rows.filter((r) => r.one > 0).length, now: rows.filter((r) => r.to > 0).length, slid: rows.filter((r) => r.to < r.one).length });

export const middle = (list: number[]) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return s.length ? Math.round((s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) * 10) / 10 : 0; };
export type Rush = { label: string; n: number; one: number; to: number; /** How many of them are above the price paid now. */ up: number };
export const RUSH: [string, number, number][] = [["Under 3 times", 0, 3], ["3 to 20 times", 3, 20], ["20 to 60 times", 20, 60], ["Over 60 times", 60, Infinity]];
/** Listings by how many times over they were asked for, with the middle result of each group. */
export function rushOf(rows: Row[]): Rush[] {
  return RUSH.map(([label, from, to]) => { const g = rows.filter((r) => r.all !== undefined && r.all >= from && r.all < to); return { label, n: g.length, one: middle(g.map((r) => r.one)), to: middle(g.map((r) => r.to)), up: g.filter((r) => r.to > 0).length }; }).filter((g) => g.n >= 5);
}

/**
 * How many of a hundred small investors get shares when all of them ask for one lot. Once there
 * are more people than lots, SEBI's rule gives one lot each to those who are drawn.
 */
export const luckyOf = (times: number, among = 100) => (times <= 1 ? among : Math.max(1, Math.round(among / times)));

/* ---------- The picture ---------- */

/** Heights go by ratio, so doubling is as far up as halving is down. */
const height = (p: number) => Math.log(Math.max(0.05, 1 + p / 100));
export type Water = { looks: Look[]; line: number; marks: { y: number; label: string }[]; months: { x: number; label: string }[] };
/** Where the name of a dot covers the fewest others: right (1) or left (-1) of it, level with it or a little above or below. */
export function nameSpot(p: Water, i: number, wide: number, w: number): { way: 1 | -1; dy: number } {
  const d = p.looks[i], spots = [0, -14, 14].flatMap((dy) => ([1, -1] as const).map((way) => ({ way, dy })));
  const hits = ({ way, dy }: { way: 1 | -1; dy: number }) => { const from = way > 0 ? d.x + 7 : d.x - 7 - wide, to = from + wide, y = d.y + dy; return (from < 0 || to > w || y < 8 ? 100 : 0) + (to > w - LANE ? 1.5 : 0) + p.looks.filter((o, j) => j !== i && o.x + o.r > from && o.x - o.r < to && Math.abs(o.y - y) < 8 + o.r).length; };
  return spots.reduce((a, b) => (hits(b) < hits(a) ? b : a));
}
/** Kept free at the right for the words, so that none of them stands on a dot. */
export const LANE = 66;
/** A hundred listings over and under the price people paid, the oldest on the left. */
export function water(rows: Pick<Row, "one" | "to" | "on">[], when: "one" | "to", w: number, h: number): Water {
  const top = 14, foot = h - 26, all = rows.flatMap((r) => [height(r.one), height(r.to)]), hi = Math.max(0.75, ...all), lo = Math.min(-0.75, ...all), r = Math.max(3.4, Math.min(6.2, w / 95));
  const Y = (v: number) => top + r + ((hi - v) / (hi - lo)) * (foot - top - r * 2), right = w - LANE, X = (i: number) => r + 6 + (i / Math.max(1, rows.length - 1)) * (right - r * 2 - 10);
  const spots = rows.map((row, i) => ({ x: X(i), y: Y(height(row[when])), home: X(i) }));
  // Dots that would cover each other step aside a little, and never far from their date.
  for (let turn = 0; turn < 24; turn++) for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
    const a = spots[i], b = spots[j], dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy), want = r * 2.1;
    if (far >= want) continue;
    const push = (Math.sqrt(Math.max(0, want * want - dy * dy)) - Math.abs(dx)) / 2, way = dx >= 0 ? 1 : -1, most = w * 0.045;
    a.x = Math.max(r + 1, a.home - most, Math.min(right - r, a.home + most, a.x - push * way)); b.x = Math.max(r + 1, b.home - most, Math.min(right - r, b.home + most, b.x + push * way));
  }
  // Named from the newest back: where two months stand too close, the older one gives way.
  const months: Water["months"] = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    if (i > 0 && rows[i - 1].on.slice(0, 7) === rows[i].on.slice(0, 7)) continue;
    const x = Math.min(X(i), right - 24);
    if (!months.length || months[0].x - x > 44) months.unshift({ x, label: new Date(rows[i].on).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }) });
  }
  return {
    looks: spots.map((s, i) => ({ x: s.x, y: s.y, r, c: rows[i][when] > 0 ? "up" : "down" })),
    line: Y(0), marks: [{ y: Y(Math.log(2)), label: "Doubled" }, { y: Y(Math.log(0.5)), label: "Halved" }], months,
  };
}

/* ---------- What is going on now ---------- */

const ORDER: Record<Stage, number> = { open: 0, closed: 1, soon: 2, listed: 3 };
/** Not trading yet. Ten days after the last bid something else has happened to it, such as a withdrawal. */
const pending = (file: IssueFile, now: number) => file.list.filter((i) => !i.on && !calledOff(i) && now - at(i.close) < 10 * DAY);
/** Issues of the moment: open, waiting to list, coming up, and then the newest listings until there are four. */
export function nowOf(file: IssueFile, now: number, least = 4, most = 8): Issue[] {
  const live = pending(file, now).sort((a, b) => ORDER[stageOf(a, now)] - ORDER[stageOf(b, now)] || (a.b === b.b ? 0 : a.b === "main" ? -1 : 1) || a.close.localeCompare(b.close) || (b.asked?.all ?? 0) - (a.asked?.all ?? 0)).slice(0, most);
  const fresh = file.list.filter(listed).filter((i) => i.b === "main").sort((a, b) => b.on.localeCompare(a.on));
  return [...live, ...fresh.slice(0, Math.max(0, least - live.length))];
}

const COUNT = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const count = (n: number) => COUNT[n] ?? String(n);
export const long = (day: string) => `${new Date(day).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })} ${new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" })}`;
/** One line for the top of the page: what can be done today. */
export function statusSays(file: IssueFile, now: number): string {
  const live = pending(file, now), of = (s: Stage) => live.filter((i) => stageOf(i, now) === s), open = of("open"), closed = of("closed"), soon = of("soon").sort((a, b) => a.open.localeCompare(b.open));
  const next = closed.map(listsOn).filter((d) => d >= today(now)).sort()[0], out: string[] = [];
  out.push(open.length ? `${count(open.length)} ${open.length === 1 ? "IPO is" : "IPOs are"} open now.` : "No IPO is open right now.");
  if (closed.length) out.push(`${count(closed.length)} ${closed.length === 1 ? "is" : "are"} waiting to list${next ? `, the first around ${long(next)}` : ""}.`);
  if (soon.length) out.push(`${count(soon.length)} more ${soon.length === 1 ? "opens" : "open"} from ${long(soon[0].open)}.`);
  return out.join(" ");
}

/** The latest main board issues small investors asked for, for the draw. */
export const drawsFrom = (file: IssueFile, now: number, most = 5): { s: string; n: string; times: number }[] =>
  file.list.filter((i) => i.b === "main" && i.asked?.small !== undefined && stageOf(i, now) !== "soon" && i.asked.small > 0.05).slice(0, most).map((i) => ({ s: i.s, n: i.n, times: i.asked!.small! }));

/** What the groups say together, and only when they do. */
export function rushSays(groups: Rush[]): string {
  const least = groups[0], most = groups.at(-1)!;
  if (most.one - least.one < 5) return "How often shares were asked for told little about the first day";
  const kept = most.to - least.to;
  return kept >= 10 ? "The most wanted rose more on day one, and have stayed ahead" : kept <= -10 ? "The most wanted rose more on day one, and have done worse since" : "The most wanted rose more on day one. The lead did not last";
}
