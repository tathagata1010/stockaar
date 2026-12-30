// Clips about new listings: a company's first day on the market, and how the last hundred have
// done. Only what happened, against the price people paid in the IPO: never whether to apply for
// one, and never the unofficial "grey market" price. The figures are the IPO corner's own
// (lib/ipo-data.ts, /ipos), so a clip and the page it points to say the same thing.
import { getIssues, warmIssues } from "@/lib/ipo-data";
import { LAST, rowsOf, timesText, type Row } from "@/lib/ipo-view";
import type { Issue, IssueFile } from "@/lib/ipos";
import type { LiveHeadline } from "@/lib/news/crawler";
import { siteUrl } from "@/lib/seo";
import { yahooFetch } from "@/lib/yahoo/client";
import { BRAND } from "./brand";
import type { Topic } from "./buzz";
import { daysOf, type Day } from "./hot";
import { FOLLOW, plain, thin, type News, type ShortPlan } from "./short";
import { shortDay, tag } from "./text";
import type { Shot } from "./timeline";

/** The round-up of the last hundred: its figures change slowly, so it does not come back sooner than this many days. */
export const ROUNDUP_EVERY = 20;
export const ROUNDUP = "IPOS";
const PAGE = "/ipos";

/* ---------- Who is new today ---------- */

/** A company on its first day: the IPO price, the day's prices every five minutes, and its last one. */
export type Newcomer = { symbol: string; name: string; day: string; issue: number; path: number[]; first: number; /** How many times over its shares were asked for. */ asked?: number };

/** The file the IPO corner shows, brought up to date first when NSE answers. */
export async function newListings(log: (m: string) => void = () => {}): Promise<IssueFile> {
  await warmIssues().catch((e) => log(`NSE's list of issues not refreshed: ${(e as Error).message}`));
  return getIssues();
}

/** Main board issues that may have started trading on this day: NSE's price file names them only in the evening. */
export const mayList = (file: IssueFile, day: string): Issue[] =>
  file.list.filter((i) => i.b === "main" && i.at && (i.on ? i.on === day : i.close < day && Date.parse(day) - Date.parse(i.close) <= 10 * 86_400_000));

/** Null unless this was its first day and the day is over. `days`: every daily price the feed has of it. */
export function firstDay(i: Issue, day: string, path: number[], days: Day[]): Newcomer | null {
  const first = i.first?.[1] ?? days.find((d) => d.day === day)?.p;
  // A price from before this day means it was listed already.
  if (!i.at || !first || (i.on ? i.on !== day : days[0]?.day !== day)) return null;
  return { symbol: i.s, name: KNOWN_AS[i.s] ?? i.n.replace(/\s*\((?:India|I)\)/i, "").trim(), day, issue: i.at, path, first, ...(i.asked ? { asked: i.asked.all } : {}) };
}

async function fiveMinutes(symbol: string, day: string): Promise<number[]> {
  const from = Math.floor(Date.parse(`${day}T09:00:00+05:30`) / 1000);
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}.NS?interval=5m&period1=${from}&period2=${from + 8 * 3600}`, { withAuth: false }).catch(() => null);
  const closes: unknown[] = res?.ok ? ((await res.json().catch(() => null))?.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? []) : [];
  return closes.filter((c): c is number => typeof c === "number" && c > 0);
}
/** The companies whose first day this was. `only`: for a draft, one that listed on another day. */
export async function newcomers(file: IssueFile, day: string, only?: string): Promise<Newcomer[]> {
  const asked = only ? file.list.filter((i) => i.s === only && i.b === "main" && i.on) : [];
  const all = await Promise.all((asked.length ? asked : mayList(file, day)).map(async (i) => {
    const on = i.on ?? day;
    return firstDay(i, on, ...(await Promise.all([fiveMinutes(i.s, on), daysOf(`${i.s}.NS`, "1mo").catch(() => [])])));
  }));
  return all.filter((n): n is Newcomer => n !== null);
}

/** What the site's page says about the last hundred, read from the page itself. Null when it does not say it. */
export type Said = { n: number; one: number; now: number };
export function readIpoPage(html: string): Said | null {
  const m = /(\d+) of the last (\d+) rose on day one\.\s*(\d+) are above water now/.exec(html.replace(/<!--.*?-->|<[^>]+>/g, " ").replace(/\s+/g, " "));
  return m ? { n: Number(m[2]), one: Number(m[1]), now: Number(m[3]) } : null;
}
export const ipoPage = () => fetch(`${siteUrl()}${PAGE}`, { signal: AbortSignal.timeout(60_000) }).then(async (r) => (r.ok ? readIpoPage(await r.text()) : null)).catch(() => null);

/* ---------- Headlines about them ---------- */

/** What people call it, where the listed name would puzzle them. */
const KNOWN_AS: Record<string, string> = { PRISMOYO: "OYO", FIBE: "Fibe" };
/** A first word many companies share says nothing alone: "Hotel Polo", "Krishna Buildspace". */
const SHARED = /^(?:hotel|krishna|bombay|gujarat|indian?|national|new|global|united|royal|prime|social|crystal|shree|shri|sri|shriram|bharat|modern|supreme|universal|eco|milestone|the|tata|adani|bajaj|reliance|mahindra|birla|jio)$/i;
const UNOFFICIAL = /\bGMP\b|gr[ea]y[- ]market/i;
const ARRIVES = /\b(?:IPOs?|list(?:s|ed|ing)?|debut\w*|shares?|stock|market)\b/i;
const has = (title: string, words: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?:$|[^\\p{L}\\p{N}])`, "iu").test(title);

/** True when a headline is about this new company. The site's list of names does not have it yet. */
export function aboutNewcomer(name: string, title: string): boolean {
  if (UNOFFICIAL.test(title)) return false;
  const w = name.split(/\s+/);
  if (has(title, w.slice(0, 2).join(" "))) return true;
  return (w.length === 1 || (w[0].length >= 5 && !SHARED.test(w[0]))) && has(title, w[0]) && ARRIVES.test(title);
}

const gain = (n: Newcomer) => (n.first / n.issue - 1) * 100;
const topicOf = (symbol: string, hs: LiveHeadline[], dayPct: number | null): Topic => ({ kind: "ipo", symbol, headlines: hs, outlets: [...new Set(hs.map((h) => h.publisher))], dayPct });
export const listingTopic = (n: Newcomer, headlines: LiveHeadline[]) => topicOf(n.symbol, headlines.filter((h) => aboutNewcomer(n.name, h.title)), gain(n));
export const roundupTopic = (headlines: LiveHeadline[]) => topicOf(ROUNDUP, headlines.filter((h) => /\bIPOs?\b|\bpublic (?:issue|offer)|market debut|\blisting (?:day|gain)/i.test(h.title) && !UNOFFICIAL.test(h.title)), null);

/* ---------- The clips ---------- */

const rupees = (n: number) => (n >= 100 ? String(Math.round(n)) : plain(n));
const size = (pct: number) => (Math.abs(pct) >= 10 ? String(Math.round(Math.abs(pct))) : plain(pct));
// The dots land where each company stood after its first day, then move to where it is now.
const TOUR: ShortPlan["tour"] = [{ do: "goto", path: PAGE }, { do: "wait", ms: 9000 }, { do: "take", as: "page", marks: { water: { text: /^\d+ are above water now\.$/, card: true } } }];
const page = (say: string): Shot => ({ say, show: "phone", take: "page", from: { zoom: 1.02 }, moves: [{ at: 0.35, to: { mark: "water", zoom: 1.12 } }] });

/** A company's first day. `said`: what our page says about the last hundred. */
export function listingPlan(n: Newcomer, said: Said, topic: Topic, { text: news }: News): ShortPlan {
  const { name } = n, pct = gain(n), flat = Math.abs(pct) < 1, down = pct < 0, p = size(pct), tone = down ? "down" as const : "up" as const;
  const hundred = Math.round((n.first / n.issue) * 100);
  const shots: Shot[] = [flat
    ? { say: `*${name}* joined the stock market today. And the price hardly *moved!*`, show: "title", sign: "?" }
    : { say: `*${name}* joined the stock market today. It ended the day *${down ? "down" : "up"} ${p}%!*`, show: "title", big: { value: Number(p), digits: p.includes(".") ? 1 : 0, unit: "%", tone } }];
  shots.push({ say: `In the IPO, one share cost *₹${rupees(n.issue)}*. The day ended at *₹${rupees(n.first)}*.`, show: "line", title: `${name}, day one`, points: thin([n.issue, ...n.path, n.first], 90), from: "IPO price", to: "Close", pct });
  if (news) shots.push({ say: news, show: "news", count: topic.headlines.length, outlets: topic.outlets });
  if (!flat) shots.push({ say: `So ₹100 at the IPO price was *₹${hundred}* by the evening.`, show: "count", value: hundred, before: "₹", under: "₹100, after day one" });
  if (n.asked && n.asked >= 5) shots.push({ say: `People had asked for *${timesText(n.asked)} times* the shares there were.`, show: "count", value: Number(timesText(n.asked)), digits: timesText(n.asked).includes(".") ? 1 : 0, after: " times", under: "the shares on offer" });
  shots.push(page(`Of the last *${said.n} IPOs*, *${said.now}* are above their price now. See them all, free on ${BRAND}!`));
  shots.push({ say: `Did *you* apply for this one? Tell us, and ${FOLLOW}`, show: "end", path: PAGE });
  return {
    date: n.day, symbol: n.symbol, kind: "ipo", name, hook: "number", shots, path: PAGE, tour: TOUR,
    title: flat ? `${name} IPO listing: shares end day one close to the IPO price` : `${name} IPO listing: shares end day one ${down ? "down" : "up"} ${p}%`,
    facts: [
      `${name} joined the stock market on ${shortDay(n.day)}. One share cost ₹${rupees(n.issue)} in the IPO and ended the day at ₹${rupees(n.first)}.`,
      ...(news ? [`In the news: ${news}`] : []),
      ...(n.asked ? [`People asked for ${timesText(n.asked)} times the shares on offer.`] : []),
      `Of the last ${said.n} main board IPOs, ${said.one} rose on day one and ${said.now} are above their IPO price now.`,
    ],
    tags: [`${tag(name)}IPO`, "IPO", "IPOListing", "ShareMarket", "StockMarketIndia"], words: [`${name} share news`, `${name} IPO listing`, `${name} share price`, `${name} IPO`, "IPO listing today", "IPO news", "new IPO"],
    cta: "How the last 100 IPOs have done:",
    stat: { label: "Day one against the IPO price", value: `${flat && Number(p) === 0 ? "" : down ? "−" : "+"}${p}%`, tone: flat ? null : tone },
    fine: `IPO price from NSE, prices of ${shortDay(n.day)}`,
  };
}

/** How the last hundred have done: on their first day, and since. Null when there are too few, or nothing to tell. */
export function roundupPlan(date: string, file: IssueFile, said: Said): ShortPlan | null {
  const rows = rowsOf(file, "main").slice(0, LAST);
  if (rows.length < 50 || said.n < 50) return null;
  const by = [...rows].sort((a, b) => b.to - a.to), top = by[0], low = by[by.length - 1];
  if (top.to <= 0 || low.to >= 0) return null;
  const lost = said.now < said.one, called = (r: Row) => KNOWN_AS[r.s] ?? r.n.replace(/\s*\((?:India|I)\)/i, "").trim();
  const short = (r: Row) => called(r).split(/\s+/).slice(0, 2).join(" ");
  const shots: Shot[] = [
    { say: `Do IPOs make *money?* We checked the *last ${said.n}!*`, show: "title", big: { value: said.n, digits: 0, unit: "", tone: null }, skip: 1 },
    { say: `*${said.one}* of them went up on the *first day*.`, show: "count", value: said.one, after: ` of ${said.n}`, of: said.n, under: "rose on their first day" },
    { say: lost ? `But today, only *${said.now}* are still above the price people *paid*.` : `And today, *${said.now}* are above the price people *paid*.`, show: "count", value: said.now, after: ` of ${said.n}`, of: said.n, under: "are above their IPO price now", reveal: true },
    { say: `*${called(top)}* rose the most, ${size(top.to)}%. *${called(low)}* fell the most, ${size(low.to)}%.`, show: "bars", title: "Since the IPO", rows: [...by.slice(0, 3), ...by.slice(-3)].map((r) => ({ name: short(r), value: Math.abs(r.to) >= 10 ? Math.round(r.to) : r.to })) },
    page(`Each *dot* here is one IPO. Find yours, free on ${BRAND}, with no login!`),
    { say: `Did *you* get shares in any of them? Tell us, and ${FOLLOW}`, show: "end", path: PAGE },
  ];
  return {
    date, symbol: ROUNDUP, kind: "ipo", name: "The last IPOs", hook: "number", shots, path: PAGE, tour: TOUR,
    title: `Last ${said.n} IPOs: ${said.one} rose on day one, ${said.now} are above the IPO price now`,
    facts: [
      `Of the last ${said.n} IPOs on NSE's main board, ${said.one} rose on their first day. ${said.now} are above their IPO price now.`,
      `${called(top)} rose the most, ${size(top.to)}%, and ${called(low)} fell the most, ${size(low.to)}%.`,
      "Not everybody who applies gets shares, and how past IPOs did says nothing about the next one.",
    ],
    tags: ["IPO", "IPOListing", "IPONews", "ShareMarket", "StockMarketIndia"], words: ["IPO news", "IPO listing gain", "new IPO", "upcoming IPO", "IPO listing", "latest IPO", "share market news"],
    cta: "Every IPO of the past year against its price:",
    stat: { label: "Above their IPO price now", value: `${said.now} of ${said.n}`, tone: null },
    fine: `From NSE, prices up to ${shortDay(file.day)}`,
  };
}
