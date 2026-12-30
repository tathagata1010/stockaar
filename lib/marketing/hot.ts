// The money topics everybody talks about, listed company or not: gold, silver, oil, the dollar,
// and what the Nifty's year came to. Gold and silver are read from a fund that trades on NSE,
// because that is what people here paid, duty included; oil from the world price in rupees, as
// the site's raw materials page shows it.
import { MATERIALS } from "@/lib/materials";
import type { LiveHeadline } from "@/lib/news/crawler";
import { yahooFetch } from "@/lib/yahoo/client";
import { BRAND } from "./brand";
import type { Topic } from "./buzz";
import { FOLLOW, plain, thin, type News, type ShortPlan } from "./short";
import type { Step } from "./takes";
import type { Shot } from "./timeline";
import { groupNum, longDay, shortDay } from "./text";

export type Day = { day: string; p: number };

type Theme = {
  id: string; name: string;
  /** What the headlines are summed up about. */
  about: string;
  feed: string;
  /** Quoted in dollars, so each day's price is turned into rupees. */
  dollars?: true;
  /** The fund the price is read from. */
  fund?: string;
  path: string; tags: string[]; /** What people type to find it. */ words: string[]; re: RegExp; not?: RegExp;
};
export const THEMES: Theme[] = [
  { id: "GOLD", name: "gold", about: "the price of gold", feed: "GOLDBEES.NS", fund: "GOLDBEES", path: "/etfs", tags: ["GoldPrice", "Gold", "GoldInvestment", "ShareMarket", "StockMarketIndia"], words: ["Gold rate news", "gold price", "gold rate", "gold price news", "gold price India", "gold price one year", "gold ETF"], re: /\bgold\b/i, not: /gold loans?|\bgold medal|muthoot|manappuram/i },
  { id: "SILVER", name: "silver", about: "the price of silver", feed: "SILVERBEES.NS", fund: "SILVERBEES", path: "/etfs", tags: ["SilverPrice", "Silver", "SilverInvestment", "ShareMarket", "StockMarketIndia"], words: ["Silver rate news", "silver price", "silver rate", "silver price news", "silver price India", "silver price one year", "silver ETF"], re: /\bsilver\b/i, not: /silver medal/i },
  { id: "OIL", name: "crude oil", about: "the price of crude oil", feed: "BZ=F", dollars: true, path: "/materials", tags: ["CrudeOil", "OilPrice", "ShareMarket", "StockMarketIndia", "StockMarket"], words: ["Oil news", "crude oil price", "oil price", "crude oil price news", "brent crude price", "crude oil price India"], re: /\bcrude\b|\boil prices?\b|\bbrent\b/i },
  { id: "DOLLAR", name: "the dollar", about: "the dollar against the rupee", feed: "INR=X", path: "/materials", tags: ["DollarVsRupee", "Rupee", "USDINR", "ShareMarket", "StockMarketIndia"], words: ["Rupee news", "dollar vs rupee", "dollar vs rupee today", "dollar rate in rupees", "USD INR"], re: /\brupee\b/i },
];

/** A year back is counted as the site's own pages count it, 360 days, so that both show one figure. */
export function yearBack(days: Day[]): Day[] {
  if (!days.length) return days;
  const from = new Date(Date.parse(days[days.length - 1].day) - 360 * 86_400_000).toISOString().slice(0, 10);
  const i = days.findLastIndex((d) => d.day <= from);
  return i > 0 ? days.slice(i) : days;
}

/** What is remarkable about a price: how far it is from the year's highest or lowest close, or what it did in a year. */
export type Stat = { kind: "high" | "low" | "year"; pct: number; month: string; day: string };

const month = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

/** Null when nothing about it would stop anybody scrolling. */
export function statOf(days: Day[]): Stat | null {
  // Less than about a year of prices is not "the past year".
  if (days.length < 230) return null;
  const now = days[days.length - 1].p;
  const high = days.reduce((a, b) => (b.p > a.p ? b : a));
  const low = days.reduce((a, b) => (b.p < a.p ? b : a));
  const below = (1 - now / high.p) * 100;
  const above = (now / low.p - 1) * 100;
  const year = (now / days[0].p - 1) * 100;
  if (below >= 15 && below >= above) return { kind: "high", pct: -below, month: month(high.day), day: high.day };
  if (above >= 20) return { kind: "low", pct: above, month: month(low.day), day: low.day };
  return Math.abs(year) >= 3 ? { kind: "year", pct: year, month: month(days[0].day), day: days[0].day } : null;
}

export function themeTopic(theme: Theme, headlines: LiveHeadline[], days: Day[]): Topic {
  const hs = headlines.filter((h) => theme.re.test(h.title) && !theme.not?.test(h.title));
  return { kind: "theme", symbol: theme.id, headlines: hs, outlets: [...new Set(hs.map((h) => h.publisher))], dayPct: statOf(days)?.pct ?? null };
}

/** Each day's price in rupees at that day's rate, as lib/materials.ts works it out. */
export function inRupees(price: Day[], rate: Day[]): Day[] {
  const out: Day[] = [];
  let k = -1;
  for (const d of price) {
    while (k + 1 < rate.length && rate[k + 1].day <= d.day) k++;
    if (k >= 0) out.push({ day: d.day, p: d.p * rate[k].p });
  }
  return out;
}

export async function daysOf(feed: string, range = "1y"): Promise<Day[]> {
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(feed)}?interval=1d&range=${range}`, { withAuth: false }).catch(() => null);
  const chart = res?.ok ? (await res.json().catch(() => null))?.chart?.result?.[0] : null;
  const shift = ((chart?.meta?.gmtoffset as number | undefined) ?? 0) * 1000;
  const closes: unknown[] = chart?.indicators?.quote?.[0]?.close ?? [];
  const out = ((chart?.timestamp ?? []) as number[]).flatMap((t, i): Day[] => (typeof closes[i] === "number" && (closes[i] as number) > 0 ? [{ day: new Date(t * 1000 + shift).toISOString().slice(0, 10), p: closes[i] as number }] : []));
  // The day still being traded comes twice: once as a day, once as the latest price.
  return out.filter((d, i) => d.day !== out[i + 1]?.day);
}

/** A split of the fund's units, or a wrong price, shows as a jump no metal makes in a day. */
const jumps = (days: Day[]) => days.some((d, i) => i > 0 && Math.abs(d.p / days[i - 1].p - 1) > 0.35);

/** A year of prices for every theme. Themes whose prices do not load are left out. */
export async function themeDays(): Promise<Map<string, Day[]>> {
  const rate = await daysOf("INR=X");
  const all = await Promise.all(THEMES.map(async (t): Promise<[string, Day[]]> => {
    const days = t.feed === "INR=X" ? rate : await daysOf(t.feed);
    return [t.id, yearBack(t.dollars ? inRupees(days, rate) : days)];
  }));
  return new Map(all.filter(([, d]) => d.length && !jumps(d)));
}

const since = (s: Stat) => (s.kind === "high" ? `from its ${s.month} high` : s.kind === "low" ? `from its ${s.month} low` : "in a year");
/** Whole numbers from ten up: easier to hear, and the last tenth changes by the hour. */
const about = (pct: number) => (Math.abs(pct) >= 10 ? String(Math.round(Math.abs(pct))) : plain(pct));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function themePlan(theme: Theme, date: string, days: Day[], topic: Topic, { text, cause }: News): ShortPlan | null {
  const stat = statOf(days);
  if (!stat) return null;
  const now = days[days.length - 1];
  const first = days[0];
  const year = (now.p / first.p - 1) * 100;
  const down = stat.pct < 0;
  const p = about(stat.pct);
  const said = `${down ? "down" : "up"} ${p}%`;
  const dollar = theme.id === "DOLLAR";
  const Name = cap(theme.name.replace(/^the /, ""));
  const shots: Shot[] = [dollar
    ? { say: `One dollar now costs *₹${plain(now.p)}!* What does that do to you?`, show: "title", big: { value: Number(now.p.toFixed(1)), digits: plain(now.p).includes(".") ? 1 : 0, unit: "", tone: null } }
    : { say: `${cap(said)} ${since(stat)}. That is *${theme.name}!*`, show: "title", big: { value: Number(p), digits: p.includes(".") ? 1 : 0, unit: "%", tone: down ? "down" : "up" }, skip: 2 }];
  // Only a reason is worth a sentence here; how much is written about it says the rest.
  const news = cause && text && (theme.re.test(text) || /\bdollar\b/i.test(text)) ? text : null;
  const many = topic.headlines.length;
  shots.push({ say: news ?? `${dollar ? "The rupee" : Name} made *${many} headlines* today, in ${topic.outlets.length} papers.`, show: "news", count: many, outlets: topic.outlets });
  const turn = Math.abs(year) < 1 ? "about where it started" : `*${year > 0 ? "up" : "down"} ${about(year)}%*`;
  shots.push({
    say: `Zoom out. Over the past year it is ${turn}${theme.dollars ? ", in rupees" : ""}.`,
    show: "line", title: `${Name}${theme.dollars ? " in rupees" : ""}, one year`, points: thin(days.map((d) => d.p), 120), from: "A year ago", to: "Now", pct: year,
  });
  // One example anybody can picture.
  const hundred = Math.round((now.p / first.p) * 100);
  const phone = (v: number) => groupNum(Math.round(v * 10) * 100);
  if (dollar) shots.push({ say: `A phone priced at 1,000 dollars is *₹${phone(now.p)}* now. A year ago it was ₹${phone(first.p)}.`, show: "count", value: Math.round(now.p * 10) * 100, before: "₹", under: "What 1,000 dollars cost" });
  if (theme.fund) shots.push({ say: `₹100 put in a ${theme.name} fund a year ago is now *₹${hundred}*.`, show: "count", value: hundred, before: "₹", under: `₹100 in a ${theme.name} fund, a year later` });
  const payers = theme.id === "OIL" ? MATERIALS.find((m) => m.feed === theme.feed)!.buyers.map((b) => b.who.toLowerCase()).slice(0, 3) : [];
  if (payers.length > 1) shots.push({ say: `Who pays for it? ${payers.map((x, i) => `${i === payers.length - 1 ? "And " : ""}*${x}*`).join(", ").replace(", And", " and")}.`, show: "tags", items: payers.map(cap), sign: "₹" });
  shots.push(theme.fund
    ? { say: `See every *gold and silver* fund, side by side. Free on ${BRAND}!`, show: "phone", take: "all", from: { zoom: 1.02 }, tap: { mark: "tab", at: 0.3 }, then: { take: "page", view: { mark: "row", zoom: 1.12 } } }
    : { say: `See which stocks *${theme.name}* touches. Free on ${BRAND}, with no login!`, show: "phone", take: "page", from: { zoom: 1.02 }, moves: [{ at: 0.25, to: { mark: "card", zoom: 1.14 } }] });
  const ask = dollar ? "Has it changed *your* plans?" : theme.id === "OIL" ? "Do you feel it at the *petrol pump?*" : `Do *you* own ${theme.name}?`;
  shots.push({ say: `${ask} Tell us, and ${FOLLOW}`, show: "end", path: theme.path });
  const tour: Step[] = theme.fund
    ? [{ do: "goto", path: theme.path }, { do: "take", as: "all", marks: { tab: { button: "Gold and silver" } } }, { do: "click", role: "button", name: "Gold and silver" }, { do: "wait", ms: 900 }, { do: "take", as: "page", marks: { row: { text: new RegExp(`^${theme.fund}$`) } } }]
    : [{ do: "goto", path: theme.path }, { do: "wait", ms: 1500 }, { do: "take", as: "page", marks: { card: { css: `a[href="#${dollar ? "us-dollar" : "crude-oil"}"]` } } }];
  return {
    date, symbol: theme.id, kind: "theme", name: Name, hook: "number", shots, path: theme.path, tour,
    title: dollar ? `Dollar vs rupee: one dollar now costs ₹${plain(now.p)}, a year ago ₹${plain(first.p)}` : `${Name} price is ${said} ${since(stat)}`,
    facts: [
      dollar ? `One US dollar costs ₹${now.p.toFixed(2)}. A year ago it was ₹${first.p.toFixed(2)}.`
        : [stat.kind === "year" ? "" : `Its ${stat.kind === "high" ? "highest" : "lowest"} close of the year was on ${longDay(stat.day)}. `, `Over the past year it is ${turn.replace(/\*/g, "")}${theme.dollars ? ", in rupees" : ""}.`].join(""),
      ...(theme.fund ? [`₹100 put in a ${theme.name} fund a year ago is now ₹${hundred}, before charges and tax.`] : []),
      ...(news ? [`In the news: ${news}`] : []),
      ...(payers.length > 1 ? [`Who pays for it: ${payers.join(", ")}.`] : []),
      "A big move says nothing about what comes next.",
    ],
    tags: theme.tags, words: theme.words, cta: theme.fund ? "Every gold and silver fund on NSE, side by side:" : "Which stocks it touches, and how:",
    stat: { label: dollar ? "Dollar in rupees, one year" : `${Name} ${since(stat)}`, value: `${(dollar ? year : stat.pct) < 0 ? "−" : "+"}${dollar ? about(year) : p}%`, tone: (dollar ? year : stat.pct) < 0 ? "down" : "up" },
    fine: theme.fund ? `Price of a ${theme.name} fund on NSE (${theme.fund}) up to ${shortDay(now.day)}` : `World price${theme.dollars ? " in rupees," : ""} up to ${shortDay(now.day)}`,
  };
}

// ---------------------------------------------------------------- the Nifty's year

export type YearMoves = { year: number; pct: number }[];
/** What each calendar year came to, from the last close of the year before to its own. */
export function yearMoves(days: Day[]): YearMoves {
  const last = new Map<number, number>();
  for (const d of days) last.set(Number(d.day.slice(0, 4)), d.p);
  const years = [...last].sort((a, b) => a[0] - b[0]);
  return years.slice(1).map(([year, p], i) => ({ year, pct: (p / years[i][1] - 1) * 100 }));
}

/** The year whose story is due: on its last evening, and in the first days after it. */
export function yearDue(today: string): number | null {
  const [y, md] = [Number(today.slice(0, 4)), today.slice(5)];
  return md === "12-31" ? y : md <= "01-04" ? y - 1 : null;
}

/** How long the run before this year was, and when the last year like it came. Null unless the year broke a run of three or more. */
export function brokeRun(moves: YearMoves, year: number): { pct: number; run: number; last: number } | null {
  const i = moves.findIndex((m) => m.year === year);
  if (i < 4 || Math.abs(moves[i].pct) < 0.5) return null;
  const sign = Math.sign(moves[i].pct);
  let k = i - 1;
  while (k >= 0 && Math.sign(moves[k].pct) !== sign) k--;
  const run = i - 1 - k;
  return k >= 0 && run >= 3 ? { pct: moves[i].pct, run, last: moves[k].year } : null;
}

/** What the site's page on the year says, read off the page so that the video and the page agree. */
export type YearCounts = { nifty?: string; fell?: number; doubled?: number; halved?: number };
export function readYearPage(html: string): YearCounts {
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const n = (re: RegExp) => { const m = re.exec(text); return m ? Number(m[1]) : undefined; };
  const nifty = /The Nifty 50 (?:fell|rose) ([\d.]+)% in \d{4}/.exec(text)?.[1];
  return { nifty, fell: n(/Of every 100 companies, (\d+) fell/), doubled: n(/(\d+) companies doubled/), halved: n(/doubled, (\d+) halved/) };
}

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen"];

export function yearPlan(date: string, year: number, moves: YearMoves, counts: YearCounts): ShortPlan | null {
  const broke = brokeRun(moves, year);
  if (!broke) return null;
  const down = broke.pct < 0;
  const [did, usual] = down ? ["fell", "rose"] : ["rose", "fell"];
  const run = NUMBERS[broke.run] ?? String(broke.run);
  const rows = moves.filter((m) => m.year <= year).slice(-7).map((m) => ({ name: String(m.year), value: m.pct }));
  const { fell, doubled, halved } = counts;
  const shots: Shot[] = [
    { say: `The Nifty just did something it last did in *${broke.last}!*`, show: "title", sign: "?" },
    { say: `For ${run} years in a row it *${usual}*. In ${year} it ${did} *${plain(broke.pct)}%*.`, show: "bars", title: "Nifty 50, year by year", rows, reveal: true },
  ];
  if (fell !== undefined) shots.push({ say: `Out of every 100 companies, *${fell} fell*.`, show: "dots", up: 100 - fell, down: fell });
  if (doubled !== undefined && halved !== undefined) shots.push({ say: `But *${doubled} companies doubled*. And *${halved} halved*.`, show: "tags", items: [`${doubled} doubled`, `${halved} halved`], sign: "" });
  shots.push({ say: `See the whole year in *one minute*. Free on ${BRAND}!`, show: "phone", take: "page", from: { zoom: 1.02 }, moves: [{ at: 0.4, to: { y: 330, zoom: 1.12 } }] });
  shots.push({ say: `Did *your stocks* beat the Nifty? Tell us, and ${FOLLOW}`, show: "end", path: `/${year}` });
  const title = `Stock market ${year}: the first year the Nifty ${did} since ${broke.last}`;
  return {
    date, symbol: `YEAR${year}`, kind: "theme", name: String(year), hook: "contrast", shots, path: `/${year}`, title,
    tour: [{ do: "goto", path: `/${year}` }, { do: "wait", ms: 2500 }, { do: "take", as: "page" }],
    facts: [
      `The Nifty 50 ${did} ${plain(broke.pct)}% in ${year}, after ${run} years in a row in which it ${usual}. The last year it ${did} was ${broke.last}.`,
      ...(fell !== undefined ? [`Of every 100 companies we cover, ${fell} fell.`] : []),
      ...(doubled !== undefined && halved !== undefined ? [`${doubled} companies doubled and ${halved} halved.`] : []),
      "One year says nothing about the next.",
    ],
    tags: ["Nifty50", `StockMarket${year}`, "ShareMarket", "StockMarketIndia", "Nifty"],
    words: [`Nifty returns ${year}`, `stock market ${year}`, `stock market ${year} India`, `share market ${year}`, "nifty 50 yearly returns", `top gainers ${year}`], cta: `${year} in one minute, with the best and worst stocks and sectors:`,
    stat: { label: `Nifty 50 in ${year}`, value: `${down ? "−" : "+"}${plain(broke.pct)}%`, tone: down ? "down" : "up" },
    fine: `Closing levels up to ${shortDay(date)}, from the exchange`,
  };
}
