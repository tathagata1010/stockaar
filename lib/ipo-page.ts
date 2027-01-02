// One IPO on a page of its own, /ipos/<name>. Only arithmetic and words here, like
// lib/ipo-view.ts, so scripts/check-ipos.mts can hold them against the figures.
import type { Look } from "./dots";
import { at, DAY, listed, listsOn, long, RUSH, stageOf, timesText, today, type Listed, type Row, type Stage } from "./ipo-view";
import { calledOff, type Issue, type IssueFile } from "./ipos";
import { slugOf } from "./utils";

/** "away": bids ended long ago and NSE shows no trading. It lists elsewhere, as NSE's own shares must, or not at all. */
export type Standing = Stage | "away";
export const standingOf = (i: Issue, now: number): Standing => { const s = stageOf(i, now); return s === "closed" && now - at(i.close) >= 10 * DAY ? "away" : s; };

/** Every issue with a page. */
export const pagesOf = (file: IssueFile): Issue[] => file.list.filter((i) => !calledOff(i) && (listed(i) || !i.on));
/** By name, or by its letters on NSE. */
export function findIssue(file: IssueFile, word: string): Issue | undefined {
  const all = pagesOf(file), w = word.toLowerCase();
  return all.find((i) => slugOf(i.n) === w) ?? all.find((i) => i.s.toLowerCase() === w);
}
export const ipoHref = (i: Pick<Issue, "n">) => `/ipos/${slugOf(i.n)}`;

export const fullDay = (day: string) => new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** What matters first, for the top of the page. */
export function leadOf(i: Issue, row: Row | undefined, now: number): string {
  const s = standingOf(i, now), asked = i.asked && i.asked.all > 0 ? i.asked.all : undefined, due = listsOn(i);
  if (row) return `Listed on ${fullDay(row.on)}. ${row.says}`;
  if (s === "soon") return `Bids open at 10 in the morning on ${long(i.open)}.`;
  if (s === "open") return `Open for bids until 5 in the evening on ${long(i.close)}.${asked ? ` Asked for ${timesText(asked)} times over so far.` : ""}`;
  if (s === "closed") return `Bids are closed.${asked ? ` It was asked for ${timesText(asked)} times over.` : ""} ${due < today(now) ? "It can start trading any day now." : `It should start trading around ${long(due)}.`}`;
  return `Bids closed on ${fullDay(i.close)}. NSE's price files show no trading in it since, so there is no price to compare.`;
}

/* ---------- ₹100, followed ---------- */

export type Lap = { id: "paid" | "open" | "one" | "now"; /** Under the button, and before the figure in the sentence. */ tab: string; lead: string; /** ₹ a share. */ each: number };
/** The stops of a share's life so far. A company on its first day has no "now" of its own yet. */
export const lapsOf = (i: Listed, lastDay: string): Lap[] => [
  { id: "paid", tab: "You paid", lead: "Say you put in", each: i.at },
  { id: "open", tab: "First trade", lead: "The first trade made it", each: i.first[0] },
  { id: "one", tab: "Day one ended", lead: "Day one ended with", each: i.first[1] },
  ...(i.on === lastDay ? [] : [{ id: "now" as const, tab: "Now", lead: "Now it is", each: i.now }]),
];
/** What ₹100 became, in whole rupees. */
export const hundredOf = (each: number, paid: number) => Math.round((each / paid) * 100);

/** One scale for all the stops, so that a dot is worth the same throughout. */
export function scaleOf(hundreds: number[]): { /** ₹ in one dot. */ unit: number; across: number; above: number; below: number; dots: number } {
  const peak = Math.max(100, ...hundreds), low = Math.min(100, ...hundreds), unit = peak <= 260 ? 1 : peak <= 650 ? 2 : Math.ceil(peak / 325), across = 20, rows = (rupees: number) => Math.ceil(Math.round(rupees / unit) / across);
  return { unit, across, above: rows(peak), below: rows(100 - low), dots: Math.round(peak / unit) };
}
/** What you hold stands on the ground: your own money, and what was added to it on top. What was lost lies under it. */
export function pile(hundred: number, scale: ReturnType<typeof scaleOf>, w: number, h: number, most = 19): { looks: Look[]; ground: number; left: number; right: number; step: number } {
  const { unit, across, above, below, dots } = scale, base = Math.round(100 / unit), held = Math.round(hundred / unit), gap = below ? 12 : 0, step = Math.min((w - 8) / across, (h - 44 - gap) / (above + below), most), left = (w - step * across) / 2, ground = 22 + above * step;
  const spot = (i: number, row: number) => ({ x: left + ((i % across) + 0.5) * step, y: ground + row * step }), r = step * 0.4;
  return {
    ground, left, right: left + step * across, step,
    looks: Array.from({ length: dots }, (_, i): Look => {
      if (i < held) return { ...spot(i, -Math.floor(i / across) - 0.5), r, c: i < base ? "d1" : "up" };
      // The last rupee is lost first, and fills the ground from the left.
      if (i < base) { const k = base - 1 - i; return { ...spot(k, 0.5 + Math.floor(k / across)), y: ground + gap + (Math.floor(k / across) + 0.5) * step, r, c: "down" }; }
      return { ...spot(i, 0), y: -8, r, c: "up", a: 0 };
    }),
  };
}

/* ---------- Beside the others ---------- */

/** Its place among the listings of its board by gain, on day one and now. Equals share the better place. */
export function placeOf(rows: Row[], slug: string): { of: number; one: number; now: number } | null {
  const me = rows.find((r) => r.slug === slug);
  return me && rows.length >= 10 ? { of: rows.length, one: 1 + rows.filter((r) => r.one > me.one).length, now: 1 + rows.filter((r) => r.to > me.to).length } : null;
}
export const placeSays = ({ one, now }: { one: number; now: number }) => (one === now ? `${nth(now)} on its first day, and ${nth(now)} now` : `${nth(one)} on its first day, ${nth(now)} now: ${now < one ? "it gained on the others" : "others overtook it"}`);

/** Listings that were wanted about as much as this one, and what became of them. */
export function alikeOf(rows: Row[], all: number | undefined, slug: string): { says: string; n: number; one: number; now: number } | null {
  const step = all === undefined ? undefined : RUSH.find(([, from, to]) => all >= from && all < to);
  if (!step) return null;
  const like = rows.filter((r) => r.slug !== slug && r.all !== undefined && r.all >= step[1] && r.all < step[2]);
  return like.length < 5 ? null : { says: `asked for ${step[0].toLowerCase()} over`, n: like.length, one: like.filter((r) => r.one > 0).length, now: like.filter((r) => r.to > 0).length };
}
/** NSE counts applications on the small board only. */
export function crowdOf(file: IssueFile, i: Issue): { people: number; more: number; of: number } | null {
  if (!i.people) return null;
  const others = file.list.filter((o) => o.b === i.b && o.people && o !== i && !calledOff(o));
  return { people: i.people, more: others.filter((o) => o.people! < i.people!).length, of: others.length };
}
/** Listings that came to the market about the same time, nearest first. */
export function nearOf(rows: Row[], i: Issue, most = 6): Row[] {
  const day = Date.parse(i.on ?? i.close), slug = slugOf(i.n);
  return rows.filter((r) => r.slug !== slug).sort((a, b) => Math.abs(Date.parse(a.on) - day) - Math.abs(Date.parse(b.on) - day)).slice(0, most).sort((a, b) => b.on.localeCompare(a.on));
}
