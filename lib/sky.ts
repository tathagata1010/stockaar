// The sky at the top of the dashboard, worked out from the clock and the day's prices. The sun crosses
// it while the market is open and the moon while it is shut. Only arithmetic, so it can be tested.
import { isTradingDay, MARKET_CLOSE_MIN, MARKET_OPEN_MIN, marketDay, startOfIstDay } from "./constants";

const MIN = 60_000, DAY = 86_400_000;
/** The first and last prices of the day, and one every five minutes between them. */
export const STEP_MIN = 5, STEPS = (MARKET_CLOSE_MIN - MARKET_OPEN_MIN) / STEP_MIN;

export type Tone = "night" | "dawn" | "day" | "dusk";
/** When each begins, in hours on India's clock. */
const FROM = { dawn: 5, day: 7, dusk: 17, night: 19 };
export const toneAt = (now: number): Tone => { const h = (now / 3_600_000 + 5.5) % 24; return h < FROM.dawn || h >= FROM.night ? "night" : h < FROM.day ? "dawn" : h < FROM.dusk ? "day" : "dusk"; };
/** The colours of a whole day while it is played again. */
export const tonePlayed = (at: number): Tone => (at < 0.05 ? "dawn" : at > 0.95 ? "dusk" : "day");

export type SkyNow = {
  tone: Tone; open: boolean;
  /** How far along its way across the sky, 0 to 1. A little outside that it is just below the ground. Null when it is not up. */
  sun: number | null; moon: number | null;
  /** When the market next opens or closes. */
  until: number;
  /** The same in words, for people who hear the page. */
  says: string;
};
/** How long before the open the sun starts to show, and how long after the close it is still going down. */
const EDGE = 45 * MIN, BELOW = 0.1;

export function skyAt(now: number): SkyNow {
  const d = marketDay(now), until = (Math.floor(now / MIN) + d.minutes) * MIN, tone = toneAt(now);
  if (d.open) {
    const from = startOfIstDay(now) + MARKET_OPEN_MIN * MIN;
    return { tone, open: true, sun: (now - from) / (until - from), moon: null, until, says: "The market is open until 3:30." };
  }
  let shut = startOfIstDay(now) + MARKET_CLOSE_MIN * MIN;
  while (shut > now || !isTradingDay(shut)) shut -= DAY;
  const since = now - shut, left = until - now;
  return { tone, open: false, sun: left < EDGE ? -BELOW * (left / EDGE) : since < EDGE ? 1 + BELOW * (since / EDGE) : null, moon: since / (since + left), until, says: `The market opens ${d.opens}.` };
}

/** How high it stands at that point of its way: 0 on the ground, 1 at the top. */
export const heightAt = (at: number) => (at < 0 ? at * 3 : at > 1 ? (1 - at) * 3 : Math.sin(Math.PI * at));

/** A wait as the parts of a clock, without the days when there are none. */
export function clockOf(ms: number): { n: string; unit: string }[] {
  const s = Math.max(0, Math.ceil(ms / 1000)), days = Math.floor(s / 86_400), two = (n: number) => String(n).padStart(2, "0");
  return [...(days ? [{ n: String(days), unit: days === 1 ? "day" : "days" }] : []), { n: two(Math.floor(s / 3600) % 24), unit: "h" }, { n: two(Math.floor(s / 60) % 60), unit: "m" }, { n: two(s % 60), unit: "s" }];
}

/** The moon's age as a share of its month: 0 is new, a half is full. Counted from the new moon of 6 January 2000. */
export const moonAge = (now: number) => { const a = ((now / DAY - 10_962.7597) / 29.530588853) % 1; return a < 0 ? a + 1 : a; };
/** The lit part of a moon of radius `r`, drawn around 0,0. */
export function litMoon(age: number, r: number): string {
  const wax = age <= 0.5, k = Math.cos(2 * Math.PI * age), side = wax ? 1 : 0, back = k > 0 === wax ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${side} 0 ${r}A${(r * Math.abs(k)).toFixed(2)} ${r} 0 0 ${back} 0 ${-r}Z`;
}

/** The day as one price every five minutes. `step` is which five minutes, counted from 9:15. */
export type DayLine = { day: string; at: { step: number; p: number }[]; before: number };
export const stepOf = (t: number) => (t - startOfIstDay(t) - MARKET_OPEN_MIN * MIN) / (STEP_MIN * MIN);
/** "11:20" for a step of the day. */
export function timeOf(step: number): string { const m = MARKET_OPEN_MIN + Math.round(step) * STEP_MIN, h = Math.floor(m / 60); return `${h > 12 ? h - 12 : h}:${String(m % 60).padStart(2, "0")}`; }
export const indianDate = (t: number) => new Date(t + 5.5 * 3_600_000).toISOString().slice(0, 10);
export function lineOf(points: { t: number; p: number }[], before: number): DayLine | null {
  const last = points.at(-1);
  if (!last || !(before > 0)) return null;
  const day = indianDate(last.t), at = points.filter((x) => indianDate(x.t) === day).map((x) => ({ step: Math.max(0, Math.min(STEPS, stepOf(x.t))), p: x.p })).filter((x, i, all) => !i || x.step > all[i - 1].step);
  return at.length ? { day, at, before } : null;
}

const WEEKDAY = (day: string) => new Date(day).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
/** What to call the day the prices are from. */
export const dayName = (day: string, now: number) => { const gap = Math.round((Date.parse(indianDate(now)) - Date.parse(day)) / DAY); return gap === 0 ? "Today" : gap === 1 ? "Yesterday" : WEEKDAY(day); };

/** The turns of a day in a few words, after "the Nifty". While the market is open it is told as unfinished. */
export function shapeOf({ at, before }: DayLine, open = false): string {
  const p = at.map((x) => x.p), first = p[0], last = p.at(-1)!, hi = Math.max(...p), lo = Math.min(...p), span = hi - lo, has = open ? "has " : "";
  const gap = (first / before - 1) * 100, end = (last / before - 1) * 100;
  // A day inside a third of a percent has no turns worth telling.
  if (at.length < 4 || Math.max(span, Math.abs(last - before)) / before < 0.0035) return `${has}hardly moved`;
  const top = at[p.lastIndexOf(hi)].step, low = at[p.indexOf(lo)].step, near = (a: number, b: number) => Math.abs(a - b) < span * 0.28;
  if (low < top) {
    if (gap < -0.15 && end > 0.05 && near(last, hi)) return `${has}won back its early loss`;
    if (near(first, lo)) return near(last, hi) ? (open ? "has climbed since the open" : "climbed all day") : (last < first ? "rose, then gave it all back" : "rose, then slipped");
    return near(last, hi) ? "fell, then climbed" : `${has}swung both ways`;
  }
  if (gap > 0.15 && end < -0.05 && near(last, lo)) return `${has}lost its early gain`;
  if (near(first, hi)) return near(last, lo) ? (open ? "has slid since the open" : "slid all day") : `fell, then ${last > first ? "won it all back" : "recovered some"}`;
  return near(last, lo) ? "rose, then fell" : `${has}swung both ways`;
}

/** The day in one line: what the Nifty did, and whether most companies went with it. The surprise, when there is one, is that they did not. */
export function headlineOf(line: DayLine | null, now: number, move: number | null, up: number, down: number, open = false): string {
  const most = (way: "up" | "down") => (open ? `most stocks are ${way}` : `most stocks ${way === "up" ? "rose" : "fell"}`), all = up + down;
  if (!line || move === null) return all ? `${up} of ${all} stocks ${open ? "are up" : "rose"}` : "";
  const day = dayName(line.day, now), when = open ? "So far today" : /^(Today|Yesterday)$/.test(day) ? day : `On ${day}`, does = shapeOf(line, open);
  const crowd = all < 50 ? "" : move > 0.05 && down > up * 1.1 ? `, yet ${most("down")}` : move < -0.05 && up > down * 1.1 ? `, yet ${most("up")}` : move > 0.05 && up > all * 0.62 ? `, and ${most("up")}${open ? "" : " too"}` : move < -0.05 && down > all * 0.62 ? `, and ${most("down")}${open ? "" : " too"}` : "";
  return `${when} the Nifty ${does}${crowd}`;
}

export type Kite = {
  s: string; n: string; m: number;
  /** Its line of business in words, and how the others in it moved on average. */
  peers?: string; pm?: number;
  /** How many times the usual number of shares changed hands. */
  v?: number;
  /** Percent below its one-year high and above its one-year low. */
  hi?: number; lo?: number;
  /** What it told the exchange in time for that day, as a sentence. */
  news?: string;
};
/** What fits in two lines on a phone. */
const TWO_LINES = 92;
/** What is known about a move, in at most two sentences. It sets facts beside the move and never says that one caused the other. */
export function whyOf(k: Kite, m = k.m): string {
  const up = m > 0, did = up ? "rose" : "fell", it = up ? "rise" : "fall", out: string[] = [], own = `, so this ${it} is its own.`, mostly = `, so most of this ${it} is its own.`;
  if (k.news) out.push(k.news);
  if (k.v && k.v >= 1.8) out.push(`${k.v.toFixed(1)} times the usual number of shares changed hands.`);
  if (up && k.hi !== undefined && k.hi <= 1) out.push("It is at its highest price in a year.");
  if (!up && k.lo !== undefined && k.lo <= 1.5) out.push("It is close to its lowest price in a year.");
  if (k.peers && k.pm !== undefined) {
    const by = Math.abs(k.pm), much = `${by.toFixed(1)}%`;
    out.push(by < 0.15 ? `Other ${k.peers} hardly moved${own}`
      : k.pm > 0 !== up ? `Other ${k.peers} ${up ? "fell" : "rose"}${own}`
      : by >= Math.abs(m) * 0.4 ? `Other ${k.peers} ${did} too, by ${much} on average.` : `Other ${k.peers} ${did} only ${much}${mostly}`);
  }
  if (k.hi !== undefined && k.hi > 1 && k.hi <= 5) out.push(`${Math.round(k.hi)}% below its one-year high.`);
  else if (k.hi !== undefined && k.hi >= 10) out.push(`Still ${Math.round(k.hi)}% below its one-year high.`);
  const said = out.slice(0, 2).join(" ");
  // The conclusion can be left to the reader when there is no room for it.
  return said.length > TWO_LINES ? said.replace(mostly, ".").replace(own, ".") : said;
}
const PEERS: Record<string, string> = { IT: "IT companies", NBFC: "lenders", FMCG: "everyday goods makers", Banks: "banks", Auto: "auto stocks", Energy: "energy stocks", "Capital Goods": "engineering stocks" };
/** What to call the others in its sector. The mixed bag has no name. */
export const peersOf = (sector: string): string | undefined => (sector === "Other" ? undefined : PEERS[sector] ?? `${sector.toLowerCase()} stocks`);
/** The news worth a sentence. Everything routine is left out, and so is anything that needs reading to be fair. */
const TOLD: Record<string, [RegExp, string][]> = {
  results: [[/result/i, "It reported results"]], orders: [[/./, "It announced a new order"]], deals: [[/./, "It announced a deal"]],
  payout: [[/buy ?back/i, "It announced a buyback of its shares"], [/bonus/i, "It announced bonus shares"], [/split|sub-?division/i, "It announced a share split"], [/dividend/i, "It announced a dividend"]],
};
const ROUTINE = /clarification|sought|allotment|conversion|intimation|record date|reminder|unclaimed|credit of|payment of|warrant/i;
/** What a company told the exchange between the close before that day and that day's own close, the only news that day's price could know. */
export function newsOf(items: { symbol: string; kind: string; text: string; at: string }[], symbol: string, day: string): string | undefined {
  const start = Date.parse(`${day}T00:00:00+05:30`), to = start + MARKET_CLOSE_MIN * MIN;
  let from = to - DAY;
  while (!isTradingDay(from)) from -= DAY;
  for (const a of items) {
    const t = Date.parse(a.at), told = a.symbol === symbol && t > from && t <= to && !ROUTINE.test(a.text) && TOLD[a.kind]?.find(([re]) => re.test(a.text));
    if (told) return `${told[1]} on ${new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.`;
  }
}

/** The day's biggest moves, from the one that fell most to the one that rose most. */
export function kitesOf(all: Kite[], rose: number, fell: number): Kite[] {
  const list = all.filter((k) => Number.isFinite(k.m) && Math.abs(k.m) <= 25).sort((a, b) => a.m - b.m);
  return list.length < rose + fell ? list : [...list.slice(0, fell), ...list.slice(-rose)];
}
/** How high each flies, 0 to 1: a half is no change. A quiet day keeps them all near the middle. */
export function flightOf(moves: number[]): number[] { const far = Math.max(2, ...moves.map(Math.abs)); return moves.map((m) => 0.5 + m / far / 2); }

/**
 * Where the kites hang, in pixels across the picture. One that would have the sun or moon behind its name
 * moves to the side with more room, and never past `from` and `to`. `half` is half the width of its name.
 */
export function spread(kites: { x: number; half: number; from: number }[], body: number | null, to: number): number[] {
  return kites.map(({ x, half, from }, i) => {
    const room = half + 24;
    if (body === null || Math.abs(x - body) >= room) return x;
    const free = (at: number) => Math.min(...kites.flatMap((k, n) => (n === i ? [] : [Math.abs(k.x - at)])), Infinity);
    const sides = [body + room, body - room].filter((at) => at >= from && at <= to - half);
    return sides.length ? sides.reduce((a, b) => (free(b) > free(a) ? b : a)) : x;
  });
}

/** Names people use, for those too long to sit on a kite. */
const BRIEF: Record<string, string> = { TCS: "TCS", HINDUNILVR: "HUL", SBIN: "SBI", LT: "L&T", "M&M": "Mahindra", "BAJAJ-AUTO": "Bajaj Auto", BHARTIARTL: "Airtel", ULTRACEMCO: "UltraTech", ADANIENT: "Adani Ent", ADANIPORTS: "Adani Ports", KOTAKBANK: "Kotak Bank", INDIGO: "IndiGo", SHRIRAMFIN: "Shriram Fin", TATACONSUM: "Tata Consumer", BEL: "BEL", ONGC: "ONGC", NTPC: "NTPC", DRREDDY: "Dr Reddy's", JIOFIN: "Jio Financial", BAJAJFINSV: "Bajaj Finserv", BAJFINANCE: "Bajaj Finance", TMPV: "Tata Motors", HCLTECH: "HCLTech", POWERGRID: "Power Grid", APOLLOHOSP: "Apollo", MAXHEALTH: "Max Health", SUNPHARMA: "Sun Pharma", TITAN: "Titan", MARUTI: "Maruti" };
export function briefName(symbol: string, name: string): string {
  if (BRIEF[symbol] || name.length <= 13) return BRIEF[symbol] ?? name;
  const w = name.split(/\s+/), two = w.slice(0, 2).join(" ");
  return two.length <= 13 && !/&$|\band$/i.test(two) ? two : w[0];
}
