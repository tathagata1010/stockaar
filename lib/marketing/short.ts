// The daily short video: what it is about, what is said and what is on the screen. Every
// figure comes from our own data; the news line comes from the day's headlines and is
// checked against them. The drawing is in film.ts, the voice in voice.ts.
import type { MarketingInputs } from "./inputs";
import { problems, shortDay } from "./text";
import type { Story } from "./types";
import type { Topic } from "./buzz";

export type Tone = "up" | "down" | null;
export type Hook = "question" | "number" | "contrast";
export const HOOKS: Hook[] = ["question", "number", "contrast"];

/** One shot: a line that is spoken and captioned, and a picture that moves with it. */
export type Shot = { say: string } & (
  | { show: "hook"; big?: { value: number; digits: number; unit: string; tone: Tone }; /** Words the big number already shows, left out of the text under it. */ skip?: number }
  | { show: "news"; count: number; outlets: string[] }
  | { show: "line"; title: string; points: number[]; from: string; to: string; pct: number }
  | { show: "dots"; up: number; down: number }
  | { show: "bars"; title: string; rows: { name: string; value: number }[] }
  | { show: "coins"; count: number; title: string }
  | { show: "page"; path: string; scroll: number }
  | { show: "end" }
);

export type ShortPlan = { date: string; symbol: string; kind: Topic["kind"]; name: string; hook: Hook; title: string; shots: Shot[]; path: string; facts: string[]; tags: string[] };

/** What people call a company, where its listed name would puzzle them. */
const KNOWN_AS: Record<string, string> = { PAYTM: "Paytm", ETERNAL: "Eternal, the owner of Zomato,", NYKAA: "Nykaa", HINDUNILVR: "Hindustan Unilever", LT: "Larsen & Toubro", SBIN: "State Bank of India", M_M: "Mahindra", POLICYBZR: "Policybazaar", DMART: "DMart", INDIGO: "IndiGo", TMPV: "Tata Motors" };
export const calledName = (symbol: string, listed: string) => KNOWN_AS[symbol.replace(/&/g, "_")] ?? listed.replace(/\s+(?:Ltd|Limited|Company|Corporation)\.?$/i, "");

/** 9.24 → "9.2", 9.0 → "9". */
export const plain = (n: number) => Math.abs(n).toFixed(1).replace(/\.0$/, "");

const verb = (pct: number) => (pct >= 4 ? ["jump", "jumped"] : pct > 0 ? ["rise", "rose"] : pct <= -4 ? ["drop", "dropped"] : ["fall", "fell"]);

export type CompanyFacts = {
  symbol: string; name: string; date: string; dayPct: number; price: number;
  /** Daily closes over a year, oldest first, ending with the latest price. */
  closes: number[];
  pe: number | null;
};

export function yearOf(f: Pick<CompanyFacts, "closes" | "price">): { pct: number; belowHigh: number } | null {
  // Less than about a year of trading is not "the past year".
  if (f.closes.length < 230 || !(f.closes[0] > 0)) return null;
  const high = Math.max(...f.closes, f.price);
  return { pct: (f.price / f.closes[0] - 1) * 100, belowHigh: (1 - f.price / high) * 100 };
}

/** The news line, and whether the papers give it as the reason for the move. */
export type News = { text: string | null; cause?: boolean };

/** Which openings make sense for these facts. "Why" needs an answer, a contrast needs one. */
export function hooksFor(day: number, year: number | null, answered: boolean): Hook[] {
  const turned = year !== null && Math.abs(year) >= 8 && Math.sign(year) !== Math.sign(day);
  return HOOKS.filter((h) => (h === "question" ? answered : h === "contrast" ? turned : true));
}

export function companyPlan(f: CompanyFacts, topic: Topic, { text: news, cause }: News, hook: Hook): ShortPlan {
  const [now, past] = verb(f.dayPct);
  const day = plain(f.dayPct);
  const year = yearOf(f);
  const tone: Tone = f.dayPct > 0 ? "up" : "down";
  const big = { value: Math.abs(f.dayPct), digits: day.includes(".") ? 1 : 0, unit: "%", tone };
  const subject = f.name.replace(/,$/, "");
  const opening: Record<Hook, string> = {
    question: `Why did ${f.name} ${now} ${day}% today?`,
    number: `${f.dayPct > 0 ? "Up" : "Down"} ${day}% in one day. That is ${subject}.`,
    contrast: `${subject} ${past} ${day}% today. Now look at the whole year.`,
  };
  const shots: Shot[] = [{ say: opening[hook], show: "hook", big, skip: hook === "number" ? 2 : 0 }];
  if (news) shots.push({ say: news, show: "news", count: topic.headlines.length, outlets: topic.outlets });
  if (year) {
    const near = year.belowHigh < 1.5 ? "That is about as high as it has been all year." : `It is ${plain(year.belowHigh)}% below its highest close of the year.`;
    const flat = Math.abs(year.pct) < 1;
    shots.push({
      say: `${hook === "contrast" ? "Over" : "Zoom out. Over"} the past year it is ${flat ? "about where it started" : `${year.pct > 0 ? "up" : "down"} ${plain(year.pct)}%`}. ${near}`,
      show: "line", title: `${subject}, one year`, points: thin([...f.closes, f.price], 120), from: "A year ago", to: "Now", pct: year.pct,
    });
  }
  const pe = f.pe !== null && f.pe >= 1.5 && f.pe <= 150 ? Math.round(f.pe) : null;
  if (pe) shots.push({ say: `At this price, people pay ₹${pe} for every ₹1 it earned in the last year.`, show: "coins", count: pe, title: "Price for each ₹1 of yearly profit" });
  shots.push({ say: "You can check all of this yourself on Stockaar. It is free, with no login.", show: "page", path: `/stock/${encodeURIComponent(f.symbol)}`, scroll: 1500 });
  shots.push({ say: `Do you own ${subject}? Tell us why.`, show: "end" });
  return {
    date: f.date, symbol: f.symbol, kind: "company", name: subject, hook, shots, path: `/stock/${encodeURIComponent(f.symbol)}`,
    title: cause ? `Why did ${subject} ${now} ${day}% today?` : `${subject} ${past} ${day}% today. What the past year shows`,
    facts: [
      `${subject} shares ${past} ${day}% on ${shortDay(f.date)}.`,
      ...(news ? [`In the news: ${news}`] : []),
      ...(year ? [`Over the past year the share is ${Math.abs(year.pct) < 1 ? "about where it started" : `${year.pct > 0 ? "up" : "down"} ${plain(year.pct)}%`}, and ${year.belowHigh < 1.5 ? "near its highest close of the year" : `${plain(year.belowHigh)}% below its highest close of the year`}.`] : []),
      ...(pe ? [`Its price is about ${pe} times what it earned per share in the last year.`] : []),
      "A big move says nothing about what comes next.",
    ],
    tags: [subject, "StockMarketIndia", "NSE"],
  };
}

/** The Nifty, not the Sensex: Yahoo's Sensex misses the closing auction (24 December 2026: 824 points down, when it closed 786 down). */
export type MarketFacts = { date: string; nifty: { price: number; changePct: number }; closes: number[]; inputs: Pick<MarketingInputs, "breadth" | "sectors"> };

export function marketPlan(f: MarketFacts, topic: Topic, { text: news, cause }: News, hook: Hook): ShortPlan {
  const pct = f.nifty.changePct;
  const points = Math.round(Math.abs(f.nifty.price - f.nifty.price / (1 + pct / 100)));
  const down = pct < 0;
  const b = f.inputs.breadth;
  const moved = b ? b.up + b.down + b.flat : 0;
  const up = b && moved ? Math.round((b.up / moved) * 100) : null;
  const fell = b && moved ? Math.round((b.down / moved) * 100) : null;
  const against = up !== null && fell !== null ? (down ? up : fell) : null;
  const opening: Record<Hook, string> = {
    question: `Why was the market ${down ? "down" : "up"} today?`,
    number: `${points} points. That is what the Nifty ${down ? "lost" : "gained"} today.`,
    contrast: against ? `The Nifty ${down ? "lost" : "gained"} ${points} points today. But ${against} of every 100 stocks still ${down ? "rose" : "fell"}.` : `The Nifty ${down ? "lost" : "gained"} ${points} points today.`,
  };
  const shots: Shot[] = [{ say: opening[hook], show: "hook", big: { value: points, digits: 0, unit: "", tone: down ? "down" : "up" }, skip: hook === "number" ? 1 : 0 }];
  if (news) shots.push({ say: news, show: "news", count: topic.headlines.length, outlets: topic.outlets });
  if (up !== null && fell !== null) shots.push({ say: `Out of every 100 stocks we track, ${up} rose and ${fell} fell.`, show: "dots", up, down: fell });
  const s = f.inputs.sectors;
  if (s.length >= 6) {
    const rows = [...s.slice(0, 3), ...s.slice(-3)].map((x) => ({ name: x.name, value: x.changePct }));
    const [top, low] = [s[0], s[s.length - 1]];
    const move = (x: { name: string; changePct: number }) => `${x.name} ${x.changePct >= 0 ? "rose" : "fell"} ${plain(x.changePct)}% on average`;
    shots.push({ say: down ? `${move(low)}. ${move(top)}.` : `${move(top)}. ${move(low)}.`, show: "bars", title: "Average move by sector", rows });
  }
  const year = yearOf({ closes: f.closes, price: f.nifty.price });
  if (year) shots.push({ say: `Zoom out. Over the past year the Nifty is ${Math.abs(year.pct) < 1 ? "about where it started" : `${year.pct > 0 ? "up" : "down"} ${plain(year.pct)}%`}.`, show: "line", title: "Nifty 50, one year", points: thin([...f.closes, f.nifty.price], 120), from: "A year ago", to: "Now", pct: year.pct });
  shots.push({ say: "See how every stock did, on one map. It is free on Stockaar, with no login.", show: "page", path: "/map", scroll: 900 });
  shots.push({ say: "How did your stocks do today? Tell us below.", show: "end" });
  return {
    date: f.date, symbol: "MARKET", kind: "market", name: "Market", hook, shots, path: "/map",
    title: cause ? `Why was the Nifty ${down ? "down" : "up"} ${points} points today?` : `The Nifty ${down ? "lost" : "gained"} ${points} points today. How wide was the ${down ? "fall" : "rise"}?`,
    facts: [
      `The Nifty 50 ${down ? "lost" : "gained"} ${points} points (${plain(pct)}%) on ${shortDay(f.date)}.`,
      ...(news ? [`In the news: ${news}`] : []),
      ...(up !== null && fell !== null ? [`Of every 100 stocks we track, ${up} rose and ${fell} fell.`] : []),
      ...(year && Math.abs(year.pct) >= 1 ? [`Over the past year the Nifty 50 is ${year.pct > 0 ? "up" : "down"} ${plain(year.pct)}%.`] : []),
      "One day says nothing about the next.",
    ],
    tags: ["Nifty", "Nifty50", "StockMarketIndia"],
  };
}

/** Fewer points, keeping the first and the last. */
export function thin(points: number[], max: number): number[] {
  if (points.length <= max) return points;
  return Array.from({ length: max }, (_, i) => points[Math.round((i * (points.length - 1)) / (max - 1))]);
}

/** Anything said that breaks the rules on advice and promises. */
export const planProblems = (p: ShortPlan): string[] => [p.title, ...p.shots.map((s) => s.say)].flatMap((t) => problems(t));

/** The words that go out with the video. */
export function shortStory(p: ShortPlan, voice: string): Story {
  const day = p.shots[0].show === "hook" ? p.shots[0].big : undefined;
  return {
    id: "short", slot: "short", date: p.date, path: p.path, hook: p.title,
    headline: p.shots[0].say, points: p.facts, cta: p.kind === "company" ? "The chart, the numbers and the last earnings call:" : "Every stock on one map:",
    method: ["Prices are from the exchange, and can be 15 minutes late. The news line sums up the day's headlines; read the reports before you act on them. The voice is computer-made."],
    tags: p.tags,
    card: {
      kicker: `In the news · ${shortDay(p.date)}`, title: p.title,
      facts: day ? [{ label: p.kind === "company" ? "Move today" : "Nifty 50, points", value: `${day.tone === "up" ? "+" : "−"}${day.value.toFixed(day.digits)}${day.unit}`, tone: day.tone }] : undefined,
      table: { head: ["In short"], align: ["left"], rows: p.facts.slice(1, -1).map((f) => ({ cells: [f] })) },
    },
    alt: `${p.title} ${p.facts.join(" ")}`,
    covers: { short: p.symbol },
    traits: { hook: p.hook, topic: p.kind, voice },
  };
}
