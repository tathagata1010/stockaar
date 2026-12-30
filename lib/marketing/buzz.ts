// What people are talking about today, worked out from the headlines of the business
// papers the site already reads. A topic is a company several papers wrote about, the market
// itself on a day it moved, or something everybody has money in, like gold (hot.ts).
// Counts come from headlines only; nothing is copied.
import { liveHeadlines, type LiveHeadline } from "@/lib/news/crawler";
import { extractSymbols } from "@/lib/mentions";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { problems } from "./text";

export type Topic = {
  kind: "company" | "market" | "theme" | "ipo";
  /** NSE symbol for a company, "MARKET" for the market, a theme's id, like "GOLD", or "IPOS" for all new listings. */
  symbol: string;
  headlines: LiveHeadline[];
  /** Different papers that wrote about it. */
  outlets: string[];
  /** How far it moved on the day, in percent. For a theme: how far from its high, its low or a year ago. For a new listing: from the IPO price. */
  dayPct: number | null;
  /** The market was well up and ended down, or the other way round: how far it was at its best or worst, in percent. */
  turnedFrom?: number;
};

/** Lists and live pages name many companies without being about any of them. */
const ROUND_UP = /stocks? to (?:watch|buy)|stocks in (?:news|focus)|highlights|\blive\b|preview|top (?:gainers|losers)|\bvs\b|trade setup|stock picks|these (?:\d+|stocks)|among \d+|\bblock deals?\b|\brewind\b|\bif you\b|f&o|technical (?:view|check)|what (?:to|should) (?:do|investors)/i;
/** "Motilal Oswal sees…" is about someone else's shares. */
const AS_ANALYST = /\b(?:sees?|says?|expects?|bets?|betting|initiates|upgrades?|downgrades?|maintains?|recommends?|picks?|raises? target|cuts? target)\b/i;
/** "Dixon's project is on track: IIFL" is IIFL's opinion on Dixon, not news about IIFL. */
const quotedAtEnd = (symbol: string, title: string) => { const end = title.split(":").slice(1).pop()?.trim() ?? ""; return !!end && end.split(/\s+/).length <= 4 && extractSymbols(end).has(symbol); };
const BROKERS = new Set(["MOTILALOFS", "ICICIBANK", "KOTAKBANK", "JMFINANCIL", "NUVAMA", "ANGELONE", "IIFL", "IIFLCAPS", "EMKAY", "GEOJITFSL", "SBICARD", "CRISIL", "ICRA", "CARERATING"]);
const MARKET = /\b(sensex|nifty(?! ?(?:it|bank|auto|pharma|next))|stock markets?|share markets?|d-street|dalal street)\b/i;

/** Words that make a group's name another company's: "Cyient DLM" is not Cyient, "Bajaj Housing" is not Bajaj Finance. */
const SISTER = /^(?:AMC|Life|Finance|Financial|Finserv|Housing|Insurance|Power|Green|Energy|Ports|Capital|Securities|Ventures|Infra\w*|Tech|Technologies|Motors|Steel|Chemicals|Electric|Foods|Retail|Digital|Health\w*|Pharma|Logistics|Renewables?|Payments|Elxsi|Communications|Consumer|Investment|Properties|Realty|Total|Jio|Hotels|Wilmar|Cements?|Fertili[sz]ers|Lifesciences|Hospitals|Mobility|Industries|Enterprises|Holdings)$/i;
const ORDINARY = /^(?:Q[1-4]\w*|FY\w*|H[12]|IPO|EV|EVs|AI|UPI|CEO|MD|CFO|NSE|BSE|US|UK|EU|UAE|GST|QIP|OFS|PSU|RBI|SEBI|LNG|ESG|PLI|JV|R&D|5G|4G|IT)$/;
const LISTED = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.name]));

/** True when the headline names a sister company rather than this one. */
export function aboutSister(symbol: string, title: string): boolean {
  const own = (LISTED.get(symbol) ?? "").toLowerCase().split(/\s+/);
  if (!own[0]) return false;
  const words = title.replace(/['’]s\b/g, "").split(/[^\w&]+/);
  let named = false;
  for (let i = 0; i < words.length; i++) {
    if (words[i].toLowerCase() !== own[0]) continue;
    let j = i + 1;
    while (j < words.length && own.includes(words[j].toLowerCase())) j++;
    const next = words[j] ?? "";
    const other = SISTER.test(next) || (/^[A-Z]{2,5}$/.test(next) && !ORDINARY.test(next) && title !== title.toUpperCase());
    // Named on its own at least once: the headline is about this company after all.
    if (!other) return false;
    named = true;
  }
  return named;
}

/**
 * The part of a headline that is about this company. "IIFL Finance gets tax relief; Dixon's
 * project on track" is two stories, and Dixon has no place in a clip on IIFL (30 December 2026).
 */
export function ownPart(symbol: string, title: string): string {
  if (extractSymbols(title).size < 2) return title;
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  let parts = title.split(/\s*[;|]\s*/);
  // Commas also sit inside a list of names, so they only part two stories when each side is one.
  if (parts.length < 2) parts = title.split(/\s*,\s*/);
  if (parts.length < 2 || parts.some((p) => words(p) < 4)) return title;
  const own = parts.filter((p) => { const named = extractSymbols(p); return !named.size || named.has(symbol); });
  return own.some((p) => extractSymbols(p).has(symbol)) ? own.join("; ") : title;
}

export function companyTopics(headlines: LiveHeadline[], dayPct: (symbol: string) => number | null): Topic[] {
  const by = new Map<string, LiveHeadline[]>();
  for (const h of headlines) {
    if (ROUND_UP.test(h.title)) continue;
    const symbols = extractSymbols(h.title);
    // Three names in one headline is a list.
    if (!symbols.size || symbols.size > 2) continue;
    for (const s of symbols) if (!(BROKERS.has(s) && (AS_ANALYST.test(h.title) || quotedAtEnd(s, h.title))) && !aboutSister(s, h.title)) by.set(s, [...(by.get(s) ?? []), { ...h, title: ownPart(s, h.title) }]);
  }
  return [...by].map(([symbol, hs]) => ({ kind: "company" as const, symbol, headlines: hs, outlets: [...new Set(hs.map((h) => h.publisher))], dayPct: dayPct(symbol) }));
}

export function marketTopic(headlines: LiveHeadline[], dayPct: number | null): Topic {
  const hs = headlines.filter((h) => MARKET.test(h.title) && !/\bhighlights\b|\blive\b|to watch/i.test(h.title));
  return { kind: "market", symbol: "MARKET", headlines: hs, outlets: [...new Set(hs.map((h) => h.publisher))], dayPct };
}

/** Where an index stood at its best or worst, when the day ended on the other side. Null on a day without such a turn. */
export function turnOf(q: { lastPrice: number; previousClose: number; dayHigh: number; dayLow: number }): { pct: number; points: number } | null {
  const pct = (p: number) => (p / q.previousClose - 1) * 100;
  const end = pct(q.lastPrice);
  const far = end < 0 ? q.dayHigh : q.dayLow;
  const was = pct(far);
  if (Math.sign(was) === Math.sign(end) || Math.abs(was) < 0.4 || Math.abs(end) < 0.2) return null;
  return { pct: was, points: Math.round(Math.abs(far - q.previousClose)) };
}

/** Talked about by so many papers that people want to know why, however little the price moved. */
export const isTalkedAbout = (t: Topic) => t.outlets.length >= 4 || (t.outlets.length >= 3 && Math.abs(t.dayPct ?? 0) >= 1);

/**
 * How much a topic is worth a video today: how many papers wrote about it, times how far it
 * moved. A company needs two papers and a move people would notice, or a crowd of papers; the
 * market needs a real fall, rise or turn, because "market flat" is no story; a theme needs
 * three papers and a price worth stopping for. A company's first day is news however the price
 * goes; the round-up of new listings has to give way to anything with a real move.
 */
export function topicScore(t: Topic): number {
  const move = Math.abs(t.dayPct ?? 0);
  const papers = Math.min(t.outlets.length, 5);
  if (papers < 2) return 0;
  if (t.kind === "ipo") return t.dayPct === null ? (papers < 3 ? 0 : papers * 0.9) : papers * (1 + Math.min(move, 45) / 30);
  if (t.kind === "theme") return papers < 3 || !move ? 0 : papers * (0.5 + Math.min(move, 30) / 20);
  if (t.kind === "market") {
    const felt = Math.max(move, t.turnedFrom === undefined ? 0 : Math.abs(t.turnedFrom - (t.dayPct ?? 0)) * 0.7);
    return felt < 0.8 ? 0 : papers * (0.4 + Math.min(felt, 3) * 0.6);
  }
  return move < 2 && !isTalkedAbout(t) ? 0 : papers * (0.5 + Math.min(move, 12) / 6);
}

/** Best topic first. Companies and themes shown in the last few days are left for another time; `lean` is what past results favour. */
export function rankTopics(topics: Topic[], opts: { recent?: string[]; lean?: Partial<Record<Topic["kind"], number>> } = {}): (Topic & { score: number })[] {
  const recent = new Set(opts.recent ?? []);
  return topics
    .filter((t) => t.kind === "market" || !recent.has(t.symbol))
    .map((t) => ({ ...t, score: topicScore(t) * (opts.lean?.[t.kind] ?? 1) }))
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score || a.symbol.localeCompare(b.symbol));
}

const REASON = /\b(?:as|after|on|amid|because|due to|following|why|over|weigh\w*|drag\w*|led by)\b/i;

/** Headlines worth summing up: no tips, no targets; those that give a reason first, then the newest. */
export const newsworthy = (hs: LiveHeadline[]) => hs.filter((h) => !problems(h.title).length && !/\btarget\b|\bbrokerage|\banalysts?\b/i.test(h.title)).sort((a, b) => Number(REASON.test(b.title)) - Number(REASON.test(a.title)) || b.publishedAt - a.publishedAt).slice(0, 12);

export { liveHeadlines };
