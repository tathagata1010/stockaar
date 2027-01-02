// What a page says when it is sent to someone. Most links here travel by WhatsApp, where the
// picture and one sentence decide whether anyone taps. So each page leads with something true
// and particular to it, worked out here from our own figures. The address asks only for a page:
// nobody can have words of their own drawn on our picture.
import { answer, fromQuery } from "./calc/run";
import { calcOf, CALCS } from "./calc";
import { money } from "./calc/say";
import { LINES, MARKET_PAGES } from "./card-lines";
import { parseCompareSlug } from "./compare";
import { asGroups, asLine, asRank, shareOut, spread, type Ink, type Look, type Tag } from "./dots";
import { gathered, grouped, ring, type Chip, type FieldTag } from "./field";
import { ASKS, fieldOf, knownOf } from "./field-data";
import { tellingOf } from "./field-facts";
import { getFundBook } from "./funds/data";
import { getFundPrices } from "./funds/prices";
import { onceMade, seriesOf, sipMade } from "./funds/view";
import { bandOf, returnsOf } from "./index-days";
import { getInvestors, mayBeListed } from "./investors";
import { getArticle } from "./learn";
import { getIndexFile } from "./market-days";
import { asBurst, asYear, seasonAt } from "./new-year";
import { getYearTurn } from "./new-year-data";
import { getIssues } from "./ipo-data";
import { findIssue, hundredOf, leadOf, pile, scaleOf } from "./ipo-page";
import { gain, LANE, LAST, listed, luckyOf, rowsOf as listings, tally, water } from "./ipo-view";
import { dateOf, moodView } from "./market-view";
import { fileSlug } from "./index-links";
import { ALL_SECTORS, NSE_SYMBOLS, SYMBOL_META_BY_SYMBOL } from "./nse-symbols";
import { asOfLabel, getScanData, type ScanData } from "./scan-data";
import { findScan, type ScanRow } from "./scans";
import { STAGES } from "./screen";
import { findTheme } from "./themes";
import { symbolParam } from "./utils";
import { summariseWeek, weekHeadline } from "./week";

export type Art = { looks: Look[]; tags?: Tag[]; chips?: Chip[] };
export type Card = {
  /** Small, at the top. */ kicker: string;
  /** Large. */ head: string;
  /** Large but quieter: the part nobody would have guessed. */ tail?: string;
  /** One line under them. */ more?: string;
  /** Drawn to fit whatever room the shape leaves. */ art: (w: number, h: number) => Art;
  foot: string;
};

const NOT_ADVICE = "For information only. Not investment advice.";
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
const moved = (v: number) => `${v >= 0 ? "Up" : "Down"} ${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
const many = (n: number, one: string, more: string) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : more}`;
const upTo = (data: ScanData) => `Prices up to ${asOfLabel(data.snap.asOf)}. Not investment advice.`;

/** Green or red, stronger the further it moved. */
const tint = (d: number | null): Pick<Look, "c" | "a"> => (!d ? { c: "soft", a: 0.9 } : { c: d > 0 ? "up" : "down", a: 0.38 + Math.min(1, Math.abs(d) / 3) * 0.62 });

/** Dots laid out in a circle of radius 1000, drawn as large as there is room for. */
const round = (at: number[], ink: (i: number) => Pick<Look, "c" | "a">, others = 0, names: FieldTag[] = []) => (w: number, h: number): Art => {
  const R = Math.min(w, h) / 2 - 2, x = (v: number) => w / 2 + (v / 1000) * R, y = (v: number) => h / 2 + (v / 1000) * R;
  return {
    looks: [
      ...Array.from({ length: others }, (_, i) => { const s = ring(i, others); return { x: w / 2 + s.x * R, y: h / 2 + s.y * R, r: Math.max(1.4, s.r * R), c: "soft" as Ink }; }),
      ...Array.from({ length: at.length / 3 }, (_, i) => ({ x: x(at[i * 3]), y: y(at[i * 3 + 1]), r: (at[i * 3 + 2] / 1000) * R, ...ink(i) })),
    ],
    chips: names.map((t) => ({ x: x(t.x), y: y(t.y), text: t.name, n: t.n, on: t.on })),
  };
};

/** Every company, coloured by how it moved. */
function wholeMarket(data: ScanData, move?: (symbol: string) => number | null): Card["art"] | null {
  const f = fieldOf(data);
  return f && round(f.at, (i) => tint(move ? move(f.symbols[i]) : f.move[i] / 10));
}
/** Some companies out of all, each with its own sector where there are enough. */
function some(data: ScanData, rows: ScanRow[], named: string | null = null): Card["art"] {
  const list = [...rows].sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0)), most = list[0]?.mc || 1, least = [...list].reverse().find((r) => r.mc)?.mc ?? most;
  const worth = list.map((r) => (r.mc || least) / most), set = grouped(worth, list.map((r) => r.sec), named) ?? { at: gathered(worth), tags: [] };
  return round(set.at, (i) => tint(list[i].d), Object.keys(data.results.rows).length - list.length, set.tags);
}
const rowsOf = (data: ScanData, symbols: string[]) => symbols.flatMap((s) => data.results.rows[s] ?? []);
const plainDots = (): Card["art"] => (w, h) => { const at = gathered(Array.from({ length: 60 }, (_, i) => 1 / (i + 1))); return round(at, (i) => ({ c: (["d1", "d2", "mark", "d3"] as const)[i % 4], a: 0.85 }))(w, h); };

async function market(kicker: string): Promise<Card> {
  const data = await getScanData().catch(() => null), f = data && fieldOf(data);
  if (!data || !f) return { kicker, head: "750 Indian companies, one dot each.", tail: "See how the market's day went.", art: plainDots(), foot: NOT_ADVICE };
  return { kicker, head: `${f.whole.n} ${f.whole.says}.`, tail: f.whole.finding, art: wholeMarket(data)!, foot: upTo(data) };
}

async function scan(id: string): Promise<Card | null> {
  const s = findScan(id), data = s && (await getScanData().catch(() => null));
  if (!s) return null;
  if (!data) return { kicker: "Stock scan", head: `${s.name}.`, tail: "See which NSE stocks pass, and the rule.", art: plainDots(), foot: NOT_ADVICE };
  const rows = rowsOf(data, data.results.byScan[id] ?? []), ask = ASKS.find((a) => a.id === id), n = rows.length;
  const told = tellingOf(rows.map(knownOf), Object.values(data.results.rows).map(knownOf), { fallen: ask?.fallen, past: data.snap.record?.scans[id], any: data.snap.record?.any });
  return { kicker: s.name, head: ask ? `${many(n, "company", "companies")} ${ask.says}.` : `${s.name}: ${n ? many(n, "company", "companies") : "none"} today.`, tail: told.finding || undefined, more: told.more || undefined, art: n ? some(data, rows, told.sector) : wholeMarket(data) ?? plainDots(), foot: upTo(data) };
}

const theme = async (id: string): Promise<Card | null> => { const t = findTheme(id); return t && together("Theme", t.kind === "group" ? `${t.name} group` : t.name.replace(/ stocks$/i, ""), t.symbols); };
const sector = async (name: string): Promise<Card | null> => ((ALL_SECTORS as string[]).includes(name) ? together("Sector", name === "Other" ? "Other companies" : name, NSE_SYMBOLS.filter((s) => s.sector === name).map((s) => s.symbol)) : null);
/** Companies that belong together, and how they have done. */
async function together(kicker: string, name: string, symbols: string[]): Promise<Card> {
  const data = await getScanData().catch(() => null);
  if (!data) return { kicker, head: `${name} stocks.`, tail: `${many(symbols.length, "company", "companies")} compared.`, art: plainDots(), foot: NOT_ADVICE };
  const rows = rowsOf(data, symbols), rose = rows.filter((r) => (r.d ?? 0) > 0).length, year = rows.filter((r) => r.r1y !== null).sort((a, b) => b.r1y! - a.r1y!), up = year.filter((r) => r.r1y! > 0).length;
  return { kicker, head: `${name}: ${rose} of ${many(rows.length, "stock", "stocks")} rose in the latest session.`, tail: year.length > 2 ? `${up} of ${year.length} are up over a year.` : undefined, more: year.length > 2 ? `Furthest up in a year: ${year[0].n}, ${signed(year[0].r1y!)}. Furthest down: ${year.at(-1)!.n}, ${signed(year.at(-1)!.r1y!)}.` : undefined, art: some(data, rows), foot: upTo(data) };
}

async function stock(raw: string): Promise<Card | null> {
  const symbol = symbolParam(raw), entry = NSE_SYMBOLS.find((s) => s.symbol === symbol);
  if (!entry) return null;
  const data = await getScanData().catch(() => null), t = data?.snap.rows[symbol], row = data?.results.rows[symbol];
  if (!data || !t || !row) return { kicker: `${symbol} on NSE`, head: `${entry.name}.`, tail: "Results, owners, calls and price in plain words.", art: plainDots(), foot: NOT_ADVICE };
  const below = row.hi, stage = t.stage ? STAGES.find((s) => s.value === t.stage)?.label.toLowerCase() : null, on = (data.results.bySymbol[symbol] ?? []).length;
  // The past year is the picture. What is said beside it is the price against its own high.
  const tail = t.r1y === null ? undefined : `${moved(t.r1y)} in a year${below === null ? "." : below < 2 ? ", and close to its high." : `, and ${Math.round(below)}% below its high.`}`;
  return { kicker: `${symbol} on NSE`, head: `${entry.name}.`, tail, more: [t.strength === null ? "" : `Strength ${t.strength} out of 99.`, stage ? `Trend: ${stage}.` : "", on ? `On ${many(on, "scan", "scans")} today.` : ""].filter(Boolean).join(" "), art: t.spark.length > 5 ? year(t.spark) : plainDots(), foot: upTo(data) };
}
/** A year of prices, a dot at a time. The last one is larger, so the line keeps clear of the edge. */
const year = (prices: number[]): Card["art"] => (w, h) => {
  const list = smooth(prices, 90), big = Math.max(1, w / 520) * 1.25, p = asLine(list, w - 24, h);
  return { looks: p.looks.map((l) => ({ ...l, x: l.x + 6, r: l.r * big })), tags: [] };
};
/** The site's groups of dots, twice as large: a picture is seen small, in a chat. */
function groups(parts: Parameters<typeof asGroups>[0], w: number, h: number): Art {
  const k = Math.min(w, h) / 270, p = asGroups(parts, w / k, h / k);
  return { looks: p.looks.map((l) => ({ ...l, x: l.x * k, y: l.y * k, r: l.r * k })), tags: p.tags.map((t) => ({ ...t, x: t.x * k, y: t.y * k, wide: t.wide * k })) };
}
/** The same line with `n` points on it. */
function smooth(list: number[], n: number): number[] {
  if (list.length >= n) return spread(list, n);
  return Array.from({ length: n }, (_, i) => { const at = (i / (n - 1)) * (list.length - 1), a = Math.floor(at), b = Math.min(list.length - 1, a + 1); return list[a] + (list[b] - list[a]) * (at - a); });
}

async function compare(slug: string): Promise<Card | null> {
  const symbols = parseCompareSlug(slug);
  if (!symbols || symbols.length < 2) return null;
  const names = symbols.map((s) => SYMBOL_META_BY_SYMBOL[s].name), data = await getScanData().catch(() => null), two = symbols.slice(0, 2), t = two.map((s) => data?.snap.rows[s]);
  const head = symbols.length === 2 ? `${names[0]} or ${names[1]}?` : `${names[0]}, ${names[1]} and ${symbols.length - 2} more, side by side.`;
  if (!data || !t.every((x) => x && x.spark.length > 5 && x.r1y !== null)) return { kicker: "Side by side", head, tail: "Growth, debt, price and returns.", art: plainDots(), foot: NOT_ADVICE };
  const lines = t.map((x) => { const l = smooth(x!.spark, 60); return l.map((v) => v / l[0]); }), inks: Ink[] = ["d1", "mark"];
  const art: Card["art"] = (w, h) => {
    const lo = Math.min(...lines.flat()), hi = Math.max(...lines.flat()), span = hi - lo || 1, r = Math.max(3, w / 130);
    return { looks: lines.flatMap((l, k) => l.map((v, i) => ({ x: 12 + (i / 59) * (w - 24), y: h * 0.12 + (1 - (v - lo) / span) * h * 0.7, r: i === 59 ? r * 1.9 : r, c: inks[k] }))), chips: [] };
  };
  return { kicker: "Side by side", head, tail: "A year from the same start.", more: `${two.map((s, k) => `${names[k]} ${signed(t[k]!.r1y!)} (${k ? "yellow" : "blue"})`).join(", ")}. The past does not decide the future.`, art, foot: upTo(data) };
}

function calculator(id: string, query: URLSearchParams): Card | null {
  const c = calcOf(id);
  if (!c) return null;
  const a = answer(c, fromQuery(c, query)), r = "error" in a ? answer(c, fromQuery(c, new URLSearchParams())) : a;
  if ("error" in r) return { kicker: "Calculator", head: `${c.name}.`, tail: c.asks, art: plainDots(), foot: NOT_ADVICE };
  const counts = r.parts && shareOut(r.parts.map((p) => p.value));
  return {
    kicker: c.name, head: r.says.replace(/([^.])$/, "$1."), more: `${c.asks} Move the figures and see yours.`,
    art: counts?.some(Boolean) ? (w, h) => groups(r.parts!.map((p, i) => ({ n: counts[i], big: money(p.value), small: p.label, ink: p.ink })), w, h) : plainDots(),
    foot: "A sum from the figures entered, not a promise. Not investment advice.",
  };
}

async function fund(id: string): Promise<Card | null> {
  const book = await getFundBook(), f = book.byId.get(id);
  if (!f) return null;
  const series = seriesOf(await getFundPrices(), id), years = series && ([10, 5, 3, 1] as const).find((y) => sipMade(series, y)), sip = years && sipMade(series!, years), once = years && onceMade(series!, years);
  const foot = "Past returns do not decide future ones. Not investment advice.";
  if (!sip || !once) return { kicker: "Mutual fund", head: `${f.n}.`, tail: "Cost, risk, and others like it.", art: plainDots(), foot };
  return { kicker: f.n, head: `₹10,000 a month for ${many(years!, "year", "years")} became ${money(sip.worth * 10_000)}.`, tail: `${money(sip.put * 10_000)} went in.`, more: `${f.n}, from its real prices.`, art: year(once.path), foot };
}

async function funds(): Promise<Card> {
  const { kinds, funds: all } = await getFundBook(), beat = kinds.filter((k) => k.group === "shares" && k.ahead.of > 10), of = beat.reduce((s, k) => s + k.ahead.of, 0), n = beat.reduce((s, k) => s + k.ahead.ahead, 0);
  if (!of) return { kicker: "Mutual funds", head: `${all.length.toLocaleString("en-IN")} mutual funds.`, tail: "What each made, and what it costs.", art: plainDots(), foot: NOT_ADVICE };
  const share = Math.round((n / of) * 100);
  return { kicker: "Mutual funds", // Said every time: counting only the ones still open flatters them all.
    head: `${share} of every 100 share funds still open beat their own index over five years.`, more: "Direct plans. Funds that closed are not counted, and most of those had done badly.", art: (w, h) => groups([{ n: share, big: String(share), small: "beat it", ink: "d1" }, { n: 100 - share, big: String(100 - share), small: "did not", ink: "soft" }], w, h), foot: "Past returns do not decide future ones. Not investment advice." };
}

async function week(): Promise<Card> {
  const data = await getScanData().catch(() => null);
  if (!data) return market("The week");
  const w = summariseWeek(data.snap, data.results), by = new Map(w.all.map((x) => [x.s, x.r])), [head, tail] = weekHeadline(w).split(/(?<=\.) (?=\d+% of)/), best = w.sectors[0], worst = w.sectors.at(-1);
  return { kicker: "The week in numbers", head, tail, more: best && worst ? `Best sector: ${best.name}, ${signed(best.r)}. Weakest: ${worst.name}, ${signed(worst.r)}.` : undefined, art: wholeMarket(data, (s) => (by.has(s) ? by.get(s)! / 2 : null)) ?? plainDots(), foot: upTo(data) };
}

async function mood(): Promise<Card> {
  const { now, monthAgo } = moodView(await getIndexFile());
  if (!now) return market("Market mood");
  return { kicker: "Market mood", head: `The market's mood is ${now.score} out of 100: ${bandOf(now.score).name.toLowerCase()}.`, tail: monthAgo === null ? undefined : `A month ago it was ${monthAgo}.`, more: "0 is the most fearful, 100 the greediest. Five measures, each one shown.", art: (w, h) => ({ looks: asRank(100, now.score, w, h).looks.map((l, i) => ({ ...l, r: l.r * (i === now.score - 1 ? 1 : 1.25), c: i < now.score ? "mark" : "soft" })) }), foot: NOT_ADVICE };
}

/** The last hundred listings over and under the price people paid, with the waterline in small dots. */
async function ipos(): Promise<Card | null> {
  const file = await getIssues(), rows = listings(file, "main").slice(0, LAST).reverse(), t = tally(rows);
  if (t.n < 30) return null;
  return {
    kicker: "IPO corner", head: `${t.one} of the last ${t.n} IPOs rose on day one.`, tail: `Today, ${t.now} are above the price people paid.`, more: "One dot for each. The line is the price paid.", foot: `NSE prices of ${dateOf(file.day)}. Not investment advice.`,
    art: (w, h) => {
      const p = water(rows, "to", w + LANE - 16, h + 14), size = Math.min(9, w / 58);
      return { looks: [...Array.from({ length: 60 }, (_, i): Look => ({ x: ((i + 0.5) / 60) * w, y: p.line, r: 1.8, c: "d1" })), ...p.looks.map((l) => ({ ...l, x: l.x + 4, r: size }))] };
    },
  };
}

/** One IPO: what ₹100 became, or the odds of getting any. */
async function ipo(word: string): Promise<Card | null> {
  const file = await getIssues(), i = findIssue(file, word), foot = `NSE prices of ${dateOf(file.day)}. Not investment advice.`;
  if (!i) return null;
  const row = listed(i) ? listings(file, i.b).find((r) => r.s === i.s && r.on === i.on) : undefined;
  if (row) {
    const hundred = hundredOf(row.now, row.at), scale = scaleOf([hundred]);
    return { kicker: "IPO corner", head: `${i.n}: ₹100 put in at the IPO is ₹${hundred} now.`, tail: `Day one ended ${gain(row.one)}.`, more: `Each dot is ₹${scale.unit}.`, foot, art: (w, h) => ({ looks: pile(hundred, scale, w, h, 40).looks }) };
  }
  const times = i.b === "main" ? i.asked?.small : undefined, k = times ? luckyOf(times) : 100, lead = leadOf(i, undefined, Date.now());
  return { kicker: "IPO corner", head: `${i.n} IPO.`, tail: lead, foot, ...(times && k < 100 ? { more: "Of a hundred small investors who ask for one lot.", art: (w: number, h: number) => groups([{ n: k, big: String(k), small: "get shares", ink: "d1" }, { n: 100 - k, big: String(100 - k), small: "do not", ink: "soft" }], w, h) } : { art: plainDots() }) };
}

async function calls(): Promise<Card> {
  const data = await getScanData().catch(() => null), up = data?.results.counts["targets-raised"] ?? 0, cut = data?.results.counts["targets-cut"] ?? 0;
  if (!data || up + cut < 3) return { kicker: "Earnings calls", head: "Every earnings call in three lines.", tail: "With the exact words behind each one.", art: plainDots(), foot: NOT_ADVICE };
  return { kicker: "Earnings calls", head: `${many(up, "company", "companies")} raised a target on their latest call.`, tail: `${cut || "None"} cut one.`, more: "Every call in three lines, with the exact words behind each.", art: (w, h) => groups([{ n: up, big: String(up), small: "raised", ink: "up" }, { n: cut, big: String(cut), small: "cut", ink: "down" }], w, h), foot: "From the companies' own transcripts. Not investment advice." };
}

async function results(): Promise<Card> {
  const data = await getScanData().catch(() => null), known = data ? Object.values(data.results.rows).filter((r) => r.ey !== null) : [];
  if (!data || known.length < 25) return { kicker: "Quarterly results", head: "Who grew, and who shrank?", tail: "The latest quarter of every company.", art: plainDots(), foot: NOT_ADVICE };
  const up = known.filter((r) => r.ey! > 0).length, share = Math.round((up / known.length) * 100);
  return { kicker: "Quarterly results", head: `${share} of every 100 companies earned more than a year ago.`, tail: `${100 - share} did not.`, more: `From the latest quarter each of ${known.length} NSE companies has reported.`, art: (w, h) => groups([{ n: share, big: String(share), small: "earned more", ink: "up" }, { n: 100 - share, big: String(100 - share), small: "did not", ink: "down" }], w, h), foot: "From company filings. Not investment advice." };
}

async function investor(slug: string): Promise<Card | null> {
  const i = (await getInvestors().catch(() => [])).find((x) => x.slug === slug);
  // Private people who are not well known get no picture of their own.
  if (!i || !mayBeListed(i)) return null;
  const top = [...i.stakes].sort((a, b) => (b.worth ?? 0) - (a.worth ?? 0)), data = await getScanData().catch(() => null), rows = data ? rowsOf(data, top.map((s) => s.symbol)) : [];
  return { kicker: "Big shareholders", head: `${i.name} is named in ${many(i.stakes.length, "NSE company", "NSE companies")}.`, tail: top[0] ? `The largest: ${top[0].name}.` : undefined, more: "Holdings of 1% or more, from the companies' own filings.", art: data && rows.length > 2 ? some(data, rows) : plainDots(), foot: NOT_ADVICE };
}

async function index(slug: string): Promise<Card | null> {
  const file = await getIndexFile(), key = fileSlug(slug), row = file.rows[key];
  if (!row) return null;
  const { y1, m1 } = returnsOf(file, key);
  return { kicker: "NSE index", head: `${row.n}.`, tail: y1 === null ? undefined : `${moved(y1)} in a year${m1 === null ? "." : `, ${moved(m1).toLowerCase()} in a month.`}`, more: "What is inside it, and whether it is cheap or dear against its own past.", art: row.d.filter(Boolean).length > 30 ? year(row.d.filter((v): v is number => !!v).slice(-250)) : plainDots(), foot: NOT_ADVICE };
}

async function guide(slug: string): Promise<Card | null> {
  const a = await getArticle(slug).catch(() => null);
  return a && { kicker: "Guide", head: a.title.replace(/([^.?!])$/, "$1."), more: a.description, art: plainDots(), foot: NOT_ADVICE };
}

/** A New Year wish: the year in dots under fireworks, one dot for each of its market days. */
async function wish(): Promise<Card | null> {
  const s = seasonAt(Date.now(), 31), turn = await getYearTurn(31);
  if (!s || !turn) return null;
  return {
    kicker: "A New Year wish", head: `Happy New Year ${s.next}!`, tail: "Tap to light the sky.", more: `One dot for each of its ${turn.ahead} market days.`, foot: NOT_ADVICE,
    art: (w, h) => {
      const S = Math.min(w, h), at: [number, number, number, Ink][] = [[0.24, 0.2, 0.17, "mark"], [0.7, 0.15, 0.13, "d1"], [0.5, 0.34, 0.1, "d3"], [0.9, 0.36, 0.09, "d2"], [0.1, 0.42, 0.07, "d4"]];
      return { looks: [...at.flatMap(([x, y, R, c]) => asBurst(w * x, h * y, S * R, c, S * 0.0085)), ...asYear(String(s.next), turn.ahead, w, h * 0.5, () => "fg").map((l) => ({ ...l, y: l.y + h * 0.5 }))] };
    },
  };
}

/** The page a card is asked for, or null when the address is not one of ours. */
export function pageOf(of: string | null): { path: string; query: URLSearchParams } | null {
  if (!of || of.length > 900 || !/^\/(?!\/)/.test(of)) return null;
  try { const u = new URL(of, "https://site.test"); return u.host === "site.test" ? { path: u.pathname.replace(/\/+$/, "") || "/", query: u.searchParams } : null; } catch { return null; }
}

export async function cardOf(of: string | null): Promise<Card> {
  const page = pageOf(of), [, a = "", b = ""] = (page?.path ?? "/").split("/").map((s) => { try { return decodeURIComponent(s); } catch { return ""; } }), path = page?.path ?? "/";
  const own = b
    ? a === "stock" ? await stock(b) : a === "scans" && b !== "match" ? await scan(b) : a === "themes" ? await theme(b) : a === "sectors" ? await sector(b) : a === "compare" ? await compare(b) : a === "calculators" ? calculator(b, page!.query)
      : a === "funds" && !["find", "compare", "category", "house"].includes(b) ? await fund(b) : a === "investors" ? await investor(b) : a === "indices" ? await index(b) : a === "learn" ? await guide(b) : a === "ipos" ? await ipo(b) : null
    : path === "/week" ? await week() : path === "/mood" ? await mood() : path === "/concalls" ? await calls() : path === "/results" ? await results() : path === "/funds" ? await funds() : path === "/wish" ? await wish() : path === "/ipos" ? await ipos() : null;
  if (own) return own;
  if (MARKET_PAGES[path]) return market(MARKET_PAGES[path]);
  // A calculator kept at an address of its own still shows its sum.
  const placed = CALCS.find((x) => x.href === path), shown = placed && calculator(placed.id, page!.query);
  if (shown) return shown;
  const line = LINES[path] ?? LINES[`/${a}`];
  if (line) {
    const data = await getScanData().catch(() => null);
    return { kicker: "Free, with no login", head: line[0], tail: line[1], art: (data && wholeMarket(data)) ?? plainDots(), foot: NOT_ADVICE };
  }
  // The home page, and anything we do not know: today's most surprising finding.
  const data = await getScanData().catch(() => null), first = data && fieldOf(data)?.asks[0];
  return (first && (await scan(first.id))) || market("The market today");
}

/** What goes in the message, above the link. */
export const sayOf = (c: Card) => [c.head, c.tail].filter(Boolean).join(" ");
