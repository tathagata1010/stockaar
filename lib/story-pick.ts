// Which pictures a company's story is made of. Every story has its price, its results and its
// answers, but how they are told depends on what happened, and the rest of it is whatever is most
// unusual about this one company: a debt nearly paid off, promoters buying, a business that
// brings in most of the money. Each candidate carries a `pull`, 0 to 100, for how much it says.
// Fixed rules over filed figures, no model, so a story costs nothing and says only what they do.
import type { Answer } from "./at-a-glance";
import { figureFits } from "./dot-type";
import { shareOut, type Ink } from "./dots";
import type { Filed, FiledPeriod } from "./filed-results";
import type { Concall, Expectation } from "./guidance/concall";
import type { Owners } from "./owners";
import { segmentView } from "./segments";
import type { YearFigures } from "./statements";
import type { StockDay } from "./stock-days";
import { DOTS, lossScene, moneyScene, ownersScene, profitScene, salesScene, verdictScene, yearScene, type Scene } from "./story";
import { formatMoney } from "./utils";
import { inLine } from "./work-names";
import type { ShareholdingBreakdown } from "./xbrl-shp";

export type Place = { /** 1 is the largest. */ at: number; of: number; kind: "group" | "theme" | "work"; name: string; about?: string };
export type Facts = {
  name: string;
  lender: boolean;
  series: StockDay[];
  /** The latest session, when the daily file does not have it yet. */
  latest?: { day: string; move: number; close: number } | null;
  nifty: { days: string[]; closes: (number | null)[] } | null;
  years: YearFigures[];
  filed?: Filed;
  shareholding: ShareholdingBreakdown[];
  owners?: Owners;
  /** What promoters bought on the exchange in six months less what they sold, percent of the company. */
  promoterNet?: number | null;
  /** An outside investor with a page of their own. */
  holder?: { name: string; pct: number } | null;
  call?: Concall;
  places: Place[];
  pe?: number | null;
  /** The middle company of the same industry. */
  typical?: { name: string; pe: number | null; keeps: number | null } | null;
  /** Percent a year. */
  dividend?: number | null;
  /** A raw material that moved, percent in three months. */
  material?: { name: string; move: number; why: string; effect: string } | null;
  /** What it is on today's list for. Its story opens with that. */
  lead?: Topic;
  answers: Answer[];
  now?: number;
};
/** What a picture is about. A story has at most one of each. */
export type Topic = "today" | "what" | "price" | "results" | "money" | "debt" | "cash" | "value" | "income" | "costs" | "owners" | "ahead";
export type Chapter = { topic: Topic; pull: number; scene: Scene; /** Good or bad news, for the word that joins it to the picture before. */ mood?: 1 | -1 };

/** The order things are told in, after the opening. */
const ORDER: Topic[] = ["today", "what", "price", "results", "money", "cash", "debt", "value", "income", "costs", "owners", "ahead"];
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Whole crores from ten up: nobody needs the paise of a profit. */
const crore = (v: number) => { const a = Math.abs(v); return formatMoney((a >= 10 && a < 1e5 ? Math.round(a) : a) * 1e7).replace(/(\.\d)0(?= lakh)/, "$1"); };
const pct = (v: number) => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1).replace(/\.0$/, "") : Math.round(Math.abs(v))}%`;
const fy = (y: string) => (y.slice(5, 7) === "03" ? `FY${y.slice(2, 4)}` : y.slice(0, 4));
const dated = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
const monthOf = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "long", timeZone: "Asia/Kolkata" });
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const times = (v: number) => (v < 10 ? v.toFixed(1).replace(/\.0$/, "") : String(Math.round(v)));
/** "Yearly profit" becomes "yearly profit", and "FY26" and "₹10" stay as they are. */
const small = (s: string) => s.replace(/^[A-Z](?=[a-z]|\s)/, (c) => c.toLowerCase());

/** The daily file with the latest session at its end. A price far from the last close is a split that the file has not been told about. */
export function upToNow(series: StockDay[], latest: Facts["latest"]): StockDay[] {
  const end = series.findLast((d) => d.close !== null);
  return latest && end && latest.day > end.day && Math.abs(latest.close / end.close! - 1) < 0.3 ? [...series, { ...end, day: latest.day, close: latest.close }] : series;
}
/** The latest session, when it was out of the ordinary for this share. */
export function todayChapter(series: StockDay[], nifty: Facts["nifty"], latest?: Facts["latest"]): Chapter | null {
  const all = upToNow(series, latest).filter((d): d is StockDay & { close: number } => d.close !== null), n = all.length;
  if (n < 60) return null;
  const move = (i: number) => (all[i].close / all[i - 1].close - 1) * 100, last = all[n - 1], now = latest && latest.day === last.day ? latest.move : move(n - 1);
  // A move beyond the exchange's daily limit is a split or a parting that has not been worked in.
  if (Math.abs(now) < 5 || Math.abs(now) > 20.5) return null;
  let i = n - 2;
  while (i > Math.max(0, n - 250) && (now > 0 ? move(i) < now : move(i) > now)) i--;
  const past = n - 1 - i, whole = i <= Math.max(0, n - 250);
  if (past < 40 && Math.abs(now) < 8) return null;
  const k = nifty?.days.indexOf(last.day) ?? -1, a = nifty?.closes[k - 1], b = nifty?.closes[k], index = k > 0 && a && b ? (b / a - 1) * 100 : null;
  return {
    topic: "today", pull: Math.min(96, 62 + Math.abs(now) * 1.6 + Math.min(12, past / 20)), mood: now > 0 ? 1 : -1,
    scene: {
      kind: "figure", text: `${now > 0 ? "+" : "-"}${pct(now)}`, way: now > 0 ? 1 : -1, ink: now > 0 ? "up" : "down",
      says: `It ${now > 0 ? "jumped" : "fell"} ${pct(now)} on ${dated(last.day)}`,
      note: `${past >= 40 ? `Its biggest one-day ${now > 0 ? "rise" : "fall"} ${whole && n >= 250 ? "in a year" : `since ${dated(all[i].day)}`}.` : "A big day for one share."}${index === null ? "" : ` The Nifty 50 ${Math.abs(index) < 0.1 ? "hardly moved" : `${index > 0 ? "rose" : "fell"} ${pct(index)}`} that day.`}`,
    },
  };
}

/** A year of prices, told by its shape. */
export function priceChapter(series: StockDay[], nifty: Facts["nifty"]): Chapter | null {
  const scene = yearScene(series, nifty);
  if (!scene || scene.kind !== "year") return null;
  const v = scene.values, first = v[0], last = v.at(-1)!, change = (last / first - 1) * 100, hi = Math.max(...v), lo = Math.min(...v), top = v.indexOf(hi), low = v.lastIndexOf(lo), off = (1 - last / hi) * 100, up = (last / lo - 1) * 100;
  const span = /in a year$|a year ago$/.test(scene.says) ? "in a year" : scene.says.match(/since .+$/)?.[0] ?? "", money = (x: number) => `₹${x.toLocaleString("en-IN", { maximumFractionDigits: x < 100 ? 2 : 0 })}`;
  const told = (says: string, pull: number): Chapter => ({ topic: "price", pull, mood: change >= 0 ? 1 : -1, scene: { ...scene, says } });
  if (!span || scene.note.startsWith("It split")) return { topic: "price", pull: 40, scene, mood: change >= 0 ? 1 : -1 };
  if (change >= 120) return told(`The price became ${times(last / first)} times as high ${span}`, 88);
  if (change >= 90) return told(`The price doubled ${span}`, 84);
  if (change <= -56) return told(`It lost ${pct(change)} of its price ${span}`, 84);
  if (change <= -46) return told(`The price halved ${span}`, 82);
  if (top >= 95 && off <= 5 && change > 8) return told(`The price is near its highest ${span === "in a year" ? "in a year" : "yet"}, up ${pct(change)}`, 50 + Math.min(25, change / 3));
  if (low >= 95 && up <= 5 && change < -8) return told(`The price is near its lowest ${span === "in a year" ? "in a year" : "yet"}, down ${pct(change)}`, 50 + Math.min(25, -change / 2));
  if (top > 12 && off >= 30 && change > -22) return told(`It climbed to ${money(hi)}, then fell ${pct(off)}`, 40 + off / 2);
  if (low > 12 && up >= 45 && change < 45) return told(`It sank to ${money(lo)}, then rose ${pct(up)}`, 40 + Math.min(25, up / 4));
  return { topic: "price", pull: 20 + Math.min(35, Math.abs(change) / 2), mood: Math.abs(change) < 2 ? undefined : change > 0 ? 1 : -1, scene };
}

const QUARTER: Record<string, string> = { "03": "January to March", "06": "April to June", "09": "July to September", "12": "October to December" };
const short = (end: string) => `${new Date(end).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }).slice(0, 3)} ${end.slice(2, 4)}`;
/** The latest quarter beside the same one a year before, when it changed enough to be news. */
export function quarterChapter(filed: Filed | undefined, now = Date.now()): Chapter | null {
  const known = (filed?.quarters ?? []).filter((q): q is FiledPeriod & { p: number } => num(q.p)), last = known.at(-1), before = last && known.find((q) => q.end.slice(0, 7) === `${Number(last.end.slice(0, 4)) - 1}${last.end.slice(4, 7)}`);
  if (!last || !before || now - Date.parse(last.end) > 200 * 86_400_000 || !QUARTER[last.end.slice(5, 7)]) return null;
  const five = known.slice(-5), run = five.length === 5 && five[0] === before ? five : [before, last], when = QUARTER[last.end.slice(5, 7)], a = before.p, b = last.p, unusual = num(last.x) && Math.abs(last.x) > Math.abs(b) * 0.25;
  if (Math.max(Math.abs(a), Math.abs(b)) < 3) return null;
  let says: string, pull: number;
  if (a <= 0 && b > 0) [says, pull] = ["It is making money again", 74];
  else if (a > 0 && b <= 0) [says, pull] = [`It lost ${crore(b)} last quarter`, 78];
  else if (a <= 0) {
    if (Math.abs(b / a - 1) < 0.25) return null;
    [says, pull] = [b > a ? `Its loss shrank to ${crore(b)} last quarter` : `Its loss grew to ${crore(b)} last quarter`, 58];
  } else {
    const g = (b / a - 1) * 100;
    if (Math.abs(g) < 25) return null;
    says = b / a >= 10 ? `Last quarter's profit went from ${crore(a)} to ${crore(b)}` : g >= 190 ? `Last quarter's profit was ${times(b / a)} times a year before` : g >= 92 ? "Last quarter's profit doubled" : g <= -47 && g >= -54 ? "Last quarter's profit halved" : `Last quarter's profit ${g > 0 ? "rose" : "fell"} ${pct(g)}`;
    pull = 40 + Math.min(28, Math.abs(g) / 4);
  }
  const counts = shareOut(run.map((q) => Math.abs(q.p)), DOTS), sum = (v: number) => (v > 0 ? `a profit of ${crore(v)}` : `a loss of ${crore(v)}`);
  return {
    topic: "results", pull, mood: b > a ? 1 : -1,
    scene: {
      kind: "stacks", says, note: `${when} brought ${sum(b)}, against ${a > 0 && b > 0 ? crore(a) : sum(a)} a year before.${unusual ? " Part of it is a one-off item." : ""}`,
      stacks: run.map((q, i) => ({ label: short(q.end), value: q.p > 0 ? crore(q.p) : `-${crore(q.p)}`, n: counts[i], loss: q.p <= 0, ink: (q.p <= 0 ? "down" : i === run.length - 1 ? "mark" : "d1") as Ink })),
    },
  };
}

/** A profit larger than the profit before tax: a business sold, a tax credit. It says little about an ordinary year. */
const oneOff = (y: YearFigures | undefined) => !!y && num(y.profit) && num(y.pbt) && y.profit > 0 && y.profit > y.pbt * 1.05;

/** Yearly profit by what it has been doing, or sales where there is no profit to show. */
export function yearsChapter(years: YearFigures[]): Chapter | null {
  const scene = profitScene(years);
  if (!scene || scene.kind !== "stacks") {
    const sales = salesScene(years), rows = years.filter((y) => num(y.sales) && y.sales > 0).slice(-5);
    if (!sales) return null;
    const grew = rows.at(-1)!.sales! / rows[0].sales!, losing = rows.every((y) => num(y.profit) && y.profit <= 0);
    return { topic: "results", pull: losing ? 52 : 26, mood: grew >= 1.05 ? 1 : grew <= 0.95 ? -1 : undefined, scene: losing && grew >= 1.4 ? { ...sales, says: `Sales are ${times(grew)} times what they were, with no profit yet` } : sales };
  }
  const rows = years.filter((y): y is YearFigures & { profit: number } => num(y.profit)).slice(-5), p = rows.map((r) => r.profit), n = p.length, last = p[n - 1], steps = p.slice(1).map((v, i) => v - p[i]);
  const told = (says: string, pull: number, mood: 1 | -1): Chapter => ({ topic: "results", pull, mood, scene: { ...scene, says } });
  const plain: Chapter = { topic: "results", pull: 26, scene, mood: last > p[0] * 1.05 ? 1 : last < p[0] * 0.95 ? -1 : undefined };
  if (/one-off gain/.test(scene.note) || last <= 0) return { ...plain, pull: last <= 0 ? 60 : 44, mood: last <= 0 ? -1 : undefined };
  // Two years running is no one-off: a company it part-owns, or tax credits.
  if (oneOff(rows[n - 1]) && oneOff(rows[n - 2])) return { ...plain, scene: { ...scene, note: `In ${fy(rows[n - 1].y)} it was more than it earned before tax. The rest came from tax credits or companies it part-owns.` } };
  if (oneOff(rows[n - 1])) return { ...plain, pull: 42, mood: undefined, scene: { ...scene, says: `Profit was ${crore(last)}, helped by a one-off`, note: `It was more than it earned before tax in ${fy(rows[n - 1].y)}, so part of it did not come from everyday business.` } };
  // The year after a one-off only looks like a fall.
  const odd = rows[n - 2];
  if (oneOff(odd) && last < odd.profit * 0.8) return { ...plain, pull: 42, mood: undefined, scene: { ...scene, says: `Profit was ${crore(last)}, without last year's one-off gain`, note: `The ${crore(odd.profit)} of ${fy(odd.y)} was more than it earned before tax, so part of it did not come from everyday business.` } };
  if (p.slice(0, -1).every((v) => v <= 0)) return told(`${fy(rows[n - 1].y)} was its first profit in ${n} years`, 72, 1);
  if (p[0] > 0 && last / p[0] >= 2.5) return told(`Yearly profit is ${times(last / p[0])} times what it was in ${fy(rows[0].y)}`, 58, 1);
  if (p[0] > 0 && steps.every((s) => s > 0)) return told(`Its profit has grown every year since ${fy(rows[0].y)}`, 46, 1);
  if (p[0] > 0 && steps.every((s) => s < 0)) return told(`Its profit has shrunk every year since ${fy(rows[0].y)}`, 54, -1);
  if (last === Math.max(...p) && steps.at(-1)! > 0 && last / p[n - 2] >= 1.2) return told(`${fy(rows[n - 1].y)} was its best year in ${n}, with ${crore(last)} of profit`, 40, 1);
  if (last < p[n - 2] * 0.7) return told(`Profit fell from ${crore(p[n - 2])} to ${crore(last)} in a year`, 50, -1);
  return plain;
}

/** What a business is called in the middle of a sentence. Places of sale become "India" and "abroad". */
export function businessName(raw: string): string {
  const s = raw.replace(/^\s*\(?[a-z0-9][).]\s+/i, "").replace(/\s*\([^)]*\)/g, "").replace(/,(?=\S)/g, ", ").replace(/^\W+|\W+$/g, "").replace(/^[A-Z]{2,5}\s*[-–:]\s*(?=[A-Z][a-z])/, "").replace(/\s*&\s*/g, " and ").replace(/\s*\/\s*/g, " and ").replace(/\s+(segments?|business(es)?|division)$/i, "").replace(/\s+/g, " ").trim();
  if (/^(sales )?(within|in )?\s*(india|domestic)( operations?| market)?$/i.test(s)) return "India";
  if (/^(overseas|outside india|exports?|rest of (the )?world|international)( operations?| market)?$/i.test(s)) return "abroad";
  return inLine(s);
}
const many = (s: string) => /[^s]s$/.test(s);
const capital = (s: string) => s.replace(/^[a-z]/, (c) => c.toUpperCase());
/** What it does, as the share of its sales each business brings in. */
export function businessChapter(filed: Filed | undefined, name: string, lender = false): Chapter | null {
  const view = segmentView(filed, name);
  if (!view) return null;
  const rows = view.rows.map((r) => ({ ...r, name: businessName(r.name) })), other = (s: string) => /^(all )?(others?|unallocat\w*|misc\w*|inter\W?segment\w*)\b/i.test(s), top = rows.find((r) => !other(r.name)) ?? rows[0];
  if (other(top.name) || top.name.length > 34 || top.name.length < 3 || /^segments?\b/.test(top.name)) return null;
  const shown = rows.filter((r) => r.share >= 2 && !other(r.name)).slice(0, 4), given = 100 - shown.reduce((a, r) => a + r.share, 0), shares = shareOut([...shown.map((r) => r.share), Math.max(0, given)], DOTS), n = shares.slice(0, -1), left = shares.at(-1)!, INK: Ink[] = ["d1", "d2", "d3", "d4"];
  if (shown.length < 2 && left < 3) return null;
  const fast = rows.filter((r) => r.share >= 5 && !other(r.name) && num(r.growth) && r.growth >= 15 && r.growth < 400).sort((a, b) => b.growth! - a.growth!)[0];
  const earning = rows.filter((r): r is typeof r & { profit: number } => num(r.profit)), all = earning.reduce((s, r) => s + Math.max(0, r.profit), 0), best = [...earning].sort((a, b) => b.profit - a.profit)[0], worst = earning.at(-1) && [...earning].sort((a, b) => a.profit - b.profit)[0];
  // The best thing to know about a mix is when the money is made somewhere other than where the sales are, or lost there.
  const loses = worst && best && worst.profit < 0 && best.profit > 0 && worst.share >= 3 && -worst.profit >= Math.max(5, all * 0.12) && !other(worst.name) && !other(best.name) ? worst : undefined;
  const part = best && all > 0 ? (best.profit / all) * 100 : 0, uneven = !loses && best && !other(best.name) && earning.length === rows.length && part - best.share >= 25 ? best : undefined, ofSales = (r: { name: string; share: number }) => { const i = shown.findIndex((x) => x.name === r.name); return i < 0 ? Math.round(r.share) : n[i]; }, about = ofSales(top), vague = /^(services?|manufacturing|products?|(financing|investment|lending) activit\w+|operations|trading|[A-Z]{4,})$/.test(top.name);
  // A lender earns income; it does not sell.
  const both = loses && `${capital(best.name)} ${many(best.name) ? "make" : "makes"} money, ${loses.name} ${many(loses.name) ? "lose" : "loses"} it`, of = lender ? "of its income" : "it sells", brief = uneven && uneven.name.length <= 26 ? uneven : undefined;
  return {
    topic: "what", pull: loses ? 64 : uneven ? 62 : top.share > 93 || vague ? 28 : fast && fast.growth! >= 30 ? 54 : 48, mood: loses ? -1 : undefined,
    scene: {
      kind: "split", says: both ? (both.length <= 66 ? both : "One business makes money, another loses it") : brief ? `${capital(brief.name)}: ₹${ofSales(brief)} of every ₹100 of ${lender ? "income" : "sales"}, but ₹${Math.round(part)} of the profit` : `₹${about} of every ₹100 ${of} comes from ${top.name}`,
      note: loses && both ? (both.length <= 66 ? `In ${view.period}, one earned ${crore(best.profit)} and the other lost ${crore(loses.profit)}. The dots are its ${lender ? "income" : "sales"}.` : `${capital(best.name)} earned ${crore(best.profit)}. ${capital(loses.name)} lost ${crore(loses.profit)}.`) : fast ? (fast.name === (brief ?? top).name ? `That part grew ${pct(fast.growth!)} in a year.` : `Growing fastest: ${fast.name}, up ${pct(fast.growth!)} in a year.`) : `Its ${lender ? "income" : "sales"} by business, in ${view.period}.`,
      parts: [...shown.map((r, i) => ({ n: n[i], big: `₹${n[i]}`, small: capital(r.name), ink: INK[i] })), ...(left > 0 ? [{ n: left, big: `₹${left}`, small: "Everything else", ink: "soft" as Ink }] : [])],
    },
  };
}
/** Where it stands among companies like it. */
export function placeChapter(places: Place[]): Chapter | null {
  const worth = (p: Place) => (p.at === 1 ? 44 : p.at <= 3 ? 36 : 16) + (p.kind === "group" ? 4 : 0) + Math.min(8, p.of / 6), p = places.filter((x) => x.of >= 5 && x.of <= DOTS && x.at <= x.of).sort((a, b) => worth(b) - worth(a))[0];
  if (!p) return null;
  const where = p.kind === "group" ? `${p.of} listed companies of the ${p.name} group` : p.kind === "theme" ? `${p.of} on our ${p.name} list` : /(companies|banks|hospitals|houses|lenders|shops|stores)$/i.test(p.name) ? `${p.of} ${inLine(p.name)}` : `${p.of} companies in ${inLine(p.name)}`;
  return { topic: "what", pull: worth(p), scene: { kind: "rank", of: p.of, at: p.at, says: `It is the ${p.at === 1 ? "" : `${nth(p.at)} `}largest of ${where}`, note: `By market value.${p.about ? ` ${p.about}` : ""}` } };
}

export function moneyChapter(years: YearFigures[], lender: boolean, typical: Facts["typical"]): Chapter | null {
  const loss = lender ? null : lossScene(years), scene = moneyScene(years, lender);
  if (loss && !scene) return { topic: "money", pull: 56, mood: -1, scene: loss };
  if (!scene || scene.kind !== "split" || oneOff(years.at(-1))) return null;
  const kept = scene.parts.find((p) => p.small === "Profit")?.n, usual = typical?.keeps ?? null;
  if (kept === undefined || usual === null || usual < 1) return { topic: "money", pull: lender ? 26 : 22, scene };
  const more = kept / usual, says = more >= 1.9 && kept >= 10 ? `It keeps ₹${kept} of every ₹100 it sells, ${more >= 2.5 ? `${times(more)} times` : "about double"} the usual` : more <= 0.55 ? `It keeps ₹${kept} of every ₹100 it sells, where ₹${Math.round(usual)} is usual` : scene.says;
  return { topic: "money", pull: 22 + Math.min(34, Math.abs(Math.log2(more)) * 20), mood: more > 1.3 ? 1 : more < 0.7 ? -1 : undefined, scene: { ...scene, says, note: `What is left after all costs and tax. The middle company in ${inLine(typical!.name)} keeps ₹${Math.round(usual)}.` } };
}

/** How much it owes, when that is unusual or has changed a great deal. */
export function debtChapter(years: YearFigures[], lender: boolean): Chapter | null {
  const rows = years.filter((y): y is YearFigures & { debt: number; equity: number } => num(y.debt) && y.debt >= 0 && num(y.equity) && y.equity > 0).slice(-5), last = rows.at(-1), first = rows[0];
  if (lender || !last || last !== rows.at(-1) || rows.length < 3) return null;
  const owes = last.debt / last.equity, was = first.debt / first.equity, stacks = (list: typeof rows) => { const n = shareOut(list.map((r) => r.debt), DOTS); return list.map((r, i) => ({ label: fy(r.y), value: r.debt < 1 ? "None" : crore(r.debt), n: n[i], loss: false, ink: "d2" as Ink })); };
  if (first.debt >= 100 && was >= 0.2 && last.debt <= first.debt * 0.5)
    return { topic: "debt", pull: 48 + Math.min(22, (1 - last.debt / first.debt) * 24), mood: 1, scene: { kind: "stacks", says: last.debt < first.debt * 0.06 ? `It has paid off nearly all its debt since ${fy(first.y)}` : `It cut its debt from ${crore(first.debt)} to ${crore(last.debt)}`, note: `It now owes ₹${Math.round(owes * 100)} for every ₹100 of its shareholders' money. In ${fy(first.y)} it was ₹${Math.round(was * 100)}.`, stacks: stacks(rows) } };
  if (last.debt >= 100 && last.debt >= first.debt * 2 && owes >= 0.5 && first.debt > 0)
    return { topic: "debt", pull: 46 + Math.min(16, owes * 6), mood: -1, scene: { kind: "stacks", says: `Its debt grew from ${crore(first.debt)} to ${crore(last.debt)}`, note: `It owes ₹${Math.round(owes * 100)} for every ₹100 of its shareholders' money. In ${fy(first.y)} it was ₹${Math.round(was * 100)}.`, stacks: stacks(rows) } };
  if (owes >= 1.5 && owes <= 20) {
    const [own, owed] = shareOut([1, owes], DOTS);
    return { topic: "debt", pull: 40 + Math.min(20, owes * 5), mood: -1, scene: { kind: "stacks", says: `It owes ₹${Math.round(owes * 100)} for every ₹100 of its own`, note: `Its shareholders' money beside its borrowings, in ${fy(last.y)}. The more it owes, the more a bad year hurts.`, stacks: [{ label: "Its own", value: crore(last.equity), n: own, loss: false, ink: "d1" }, { label: "Borrowed", value: crore(last.debt), n: owed, loss: false, ink: "d2" }] } };
  }
  return null;
}

/** Profit on paper beside the cash that came in, over three years. */
export function cashChapter(years: YearFigures[], lender: boolean): Chapter | null {
  const rows = years.slice(-3);
  if (lender || rows.length < 3 || rows.some((y) => !num(y.ocf) || !num(y.profit))) return null;
  const profit = rows.reduce((s, y) => s + y.profit!, 0), cash = rows.reduce((s, y) => s + y.ocf!, 0), ratio = cash / profit;
  if (profit < 50 || rows.some((y) => y.profit! <= 0 || oneOff(y)) || (ratio > 0.6 && ratio < 1.9) || ratio > 6) return null;
  const n = shareOut([profit, Math.max(0, cash)], DOTS), dry = cash <= 0;
  return {
    topic: "cash", pull: dry ? 60 : ratio <= 0.6 ? 54 - ratio * 16 : 30, mood: ratio < 1 ? -1 : 1,
    scene: {
      kind: "stacks", says: dry ? `It reported ${crore(profit)} of profit, but no cash came in` : ratio <= 0.6 ? `Of every ₹100 of profit, only ₹${Math.round(ratio * 100)} came in as cash` : `For every ₹100 of profit, ₹${Math.round(ratio * 100)} came in as cash`,
      note: ratio <= 0.6 ? "Over the last three years. Often it is money that customers still owe, or stock waiting to be sold." : "Over the last three years. Wear and tear lowers the profit but takes no cash.",
      stacks: [{ label: "Profit", value: crore(profit), n: n[0], loss: false, ink: "d1" }, { label: "Cash", value: dry ? `-${crore(cash)}` : crore(cash), n: n[1], loss: dry, ink: "d3" }],
    },
  };
}

/** What a buyer pays for a rupee of its yearly profit, beside the usual in its industry. */
export function valueChapter(pe: number | null | undefined, typical: Facts["typical"]): Chapter | null {
  if (!num(pe) || pe < 3 || pe > 400 || !typical?.pe) return null;
  const more = pe / typical.pe;
  if (more < 1.6 && more > 0.62) return null;
  const n = shareOut([pe, typical.pe], DOTS);
  return { topic: "value", pull: 34 + Math.min(26, Math.abs(Math.log2(more)) * 16), scene: { kind: "stacks", says: `A buyer pays ₹${Math.round(pe)} for each ₹1 it earns in a year`, note: `For the middle company in ${inLine(typical.name)} it is ₹${Math.round(typical.pe)}. ${more > 1 ? "The price already counts on growth." : "The market expects less of it, rightly or not."}`, stacks: [{ label: "This one", value: `₹${Math.round(pe)}`, n: n[0], loss: false, ink: "mark" }, { label: "The usual", value: `₹${Math.round(typical.pe)}`, n: n[1], loss: false, ink: "soft" }] } };
}
export function incomeChapter(yearly: number | null | undefined): Chapter | null {
  if (!num(yearly) || yearly < 3 || yearly > 14) return null;
  const paid = Math.round(yearly * 10) * 10;
  return { topic: "income", pull: 34 + yearly * 4, mood: 1, scene: { kind: "figure", text: `₹${paid}`, way: 0, ink: "d3", says: `₹10,000 of its shares paid about ₹${paid} in dividends`, note: "At today's price, over the past year. A company can pay more or less, or stop." } };
}
export function costsChapter(m: Facts["material"]): Chapter | null {
  if (!m || Math.abs(m.move) < 8) return null;
  return { topic: "costs", pull: 30 + Math.min(26, Math.abs(m.move)), scene: { kind: "figure", text: `${m.move > 0 ? "+" : "-"}${Math.round(Math.abs(m.move))}%`, way: m.move > 0 ? 1 : -1, ink: "d2", says: `${m.name} ${m.move > 0 ? "rose" : "fell"} ${Math.round(Math.abs(m.move))}% in three months`, note: `${m.why.replace(/\.$/, "")}. ${m.effect}` } };
}

/** Who owns it, led by whoever has been moving. */
export function ownersChapter(f: Pick<Facts, "shareholding" | "owners" | "promoterNet" | "holder">): Chapter | null {
  const scene = ownersScene(f.shareholding, f.owners);
  if (!scene || scene.kind !== "split") return null;
  const mine = scene.parts.find((p) => p.small === "Promoters")?.n, net = f.promoterNet ?? 0, held = mine === undefined ? "" : ` Together they own ${mine} of every 100 shares.`;
  if (mine !== undefined && Math.abs(net) >= 0.25) return { topic: "owners", pull: 50 + Math.min(20, Math.abs(net) * 6), mood: net > 0 ? 1 : -1, scene: { ...scene, says: `Its promoters ${net > 0 ? "bought" : "sold"} ${net > 0 ? "another " : ""}${pct(net)} of it`, note: `On the exchange, in the past six months.${held}` } };
  const latest = f.shareholding.at(-1), first = /has changed hands|^In /.test(scene.note) ? f.shareholding.slice(-5)[0] : undefined, by = latest && first ? latest.fii - first.fii : 0;
  if (latest && first && Math.abs(by) >= 4) return { topic: "owners", pull: 42 + Math.min(18, Math.abs(by) * 1.6), mood: by > 0 ? 1 : -1, scene: { ...scene, says: `Foreign institutions went from ${Math.round(first.fii)} to ${Math.round(latest.fii)} of every 100 shares`, note: `In a year.${mine === undefined ? " It has no promoter." : ` Its promoters own ${mine}.`}` } };
  const state = f.owners?.holders.some((h) => h.kind === "promoter" && h.pct > 25 && /president of india|government of|governor of/i.test(h.name));
  if (state && mine !== undefined) return { topic: "owners", pull: 38, scene: { ...scene, says: `The government owns ${mine} of every 100 shares` } };
  if (f.holder && f.holder.pct >= 1) return { topic: "owners", pull: 43, scene: { ...scene, note: `${f.holder.name} owns ${pct(f.holder.pct)} of it, by its latest filing.` } };
  if (mine === undefined) return { topic: "owners", pull: 36, scene };
  return { topic: "owners", pull: mine >= 74 ? 32 : mine <= 20 ? 32 : 20, scene: mine === 75 ? { ...scene, says: "Its promoters own 75 of every 100 shares, the usual limit" } : scene };
}

const KNOWN = /^(?:FY\d\d|US|USA|UK|UAE|AI|EV|EVs|IT|LED|PVC|LNG|CNG|LPG|TV|AC|ACs|SUV|SUVs|MW|GW)$/;
const AMOUNT = "₹\\s?[\\d,]+(?:\\s?(?:-|to)\\s?₹?[\\d,]+)? Cr|\\d+(?:\\.\\d+)?%?\\s?(?:-|to)\\s?\\d+(?:\\.\\d+)?%|\\d+(?:\\.\\d+)?%";
const NOUN = "(?:(?:consolidated|overall|total|company|domestic|export|international) )?(?:sales|profit|operating profit|volume|credit|loan|order)(?: growth| intake)|(?:consolidated |overall )?(?:sales|profit|operating profit|operating margin|gross margin|net margin|margin|credit cost|order intake)";
const BY = new RegExp(`^(?:(FY\\d\\d|this year|next year) )?(?:target |guidance )?(${NOUN})(?: (?:guidance|target|guided|aim|to be|is|at|of|around|about|over|above|at least|maintained|reiterated|remains|kept|raised to|cut to|lowered to))* (${AMOUNT})(?: (?:maintained|reiterated|guidance|target))*(?: (?:for|in|by) (FY\\d\\d|the year|this year|next year)| (this year|next year))?$`, "i");
// It has to start with an everyday word, or a stray name reads as nonsense.
const TO = /^(?!.*\b(?:if|could|may|might|was|has|have|increased|recogni[sz]ed|expected|aspir\w*|today|plus|late|minimum|guidance)\b)(?!.*grow ₹)(?:FY\d\d|Sales|Consolidated|Operating|Gross|Net|Margin|Volumes?|Credit|Loan|Capacity|Domestic|International|Exports?|Overseas|Online|Retail|Total|Overall|Company|Orders?|Profit|Value|Spending|Capital|Data|Specialty|Payment|Store|Production|Debt|Deposits|Advances|Costs?|Services|Digital|Industry|Rural|Wholesale|US|EV) .{0,46}? to (?:reach|grow|cross|touch|be|stay|remain|decline|fall|rise|sustain|return|exceed|improve|increase|double)\b.*\d/i;
/** A line from a call as a sentence in everyday words, or null when it would need an accountant, or guessing. */
export function inPlainWords(raw: string): string | null {
  const text = raw.replace(/\bEBITDA margins?\b/gi, "operating margin").replace(/\bEBITDA\b/g, "operating profit").replace(/\bPAT\b/g, "profit").replace(/\b(?:YoY|y-o-y|year[- ]on[- ]year)\b/gi, "on the year before").replace(/\btop ?line\b/gi, "sales").replace(/\bcapex\b/gi, "spending on new capacity").replace(/\brevenues?\b/gi, "sales").replace(/\bmargins\b/gi, "margin")
    .replace(/\bH([12])(?: of)? ?FY ?'?(\d\d)\b/g, (_, h: string, y: string) => `the ${h === "1" ? "first" : "second"} half of FY${y}`).replace(/\bcrores?\b/gi, "Cr").replace(/\bper ?cent\b/gi, "%").replace(/\b(in|for|by) the the\b/g, "$1 the").replace(/\s+/g, " ").replace(/\.$/, "").trim();
  if (text.length > 84 || /\b(bps|basis points|QoQ|CAGR|RoE|RoCE|incremental|ramp|run[- ]rate|steady[- ]state|leverage|normali[sz]e\w*|accretive|inorganic|sequential|calibrated|spread|yield|penetration|mix|swing|tax|negative|Q[1-4]|H[12])\b/i.test(text)) return null;
  // Initials that are not in everyday use.
  if (text.split(/[\s,()/-]+/).some((w) => /^[A-Z]{2,}s?$/.test(w) && !KNOWN.test(w))) return null;
  const by = text.match(BY), line = (s: string) => inLine(s).replace(/^(Next|This|Full) /, (c) => c.toLowerCase());
  // "Sales of 20%" leaves out the word that matters.
  if (by && /%$/.test(by[3]) && /(sales|profit|intake)$/i.test(by[2])) return null;
  if (by) { const when = by[1] ?? by[4] ?? by[5]; return `It expects ${line(by[2]).toLowerCase().replace(/^(?=[aeiou].*margin$)/, "an ").replace(/^(?=[^aeiou].*margin$|margin$)/, "a ")} of ${by[3].replace(/\s?-\s?/g, " to ")}${when ? (/^FY/i.test(when) ? ` in ${when.toUpperCase()}` : /^the/i.test(when) ? " for the year" : ` ${when.toLowerCase()}`) : ""}`; }
  return TO.test(text) && !/\bspent\b/i.test(text) ? `It expects ${small(text).replace(/(\d%|Cr) (FY\d\d)$/, "$1 in $2")}` : null;
}
/** The figure in an expectation, short enough to be written in dots. */
export function figureOf(o: Pick<Expectation, "value" | "text">): string | null {
  const v = (o.value ?? "").replace(/\s*(?:to|–|—)\s*/g, "-").replace(/\s+/g, ""), share = v.match(/^\D{0,8}(\d+(?:\.\d+)?)%?(?:-(\d+(?:\.\d+)?))?%$/), money = v.match(/^₹?([\d,]{2,7})(?:crores?|cr)?$/i);
  const text = share ? `${share[1]}${share[2] ? `-${share[2]}` : ""}%` : money && new RegExp(`₹\\s?${money[1]}\\s?(?:cr|crores?)\\b`, "i").test(o.text) ? `₹${money[1]}` : null;
  // The figure has to be the one the sentence gives.
  return text && figureFits(text) && new RegExp(`(^|[^\\d.,])${(share ?? money)![1].replace(".", "\\.")}(?![\\d,]*\\d)`).test(o.text) ? text : null;
}
/** What management said it expects, in its own figure. */
export function aheadChapter(call: Concall | undefined, now = Date.now()): Chapter | null {
  if (!call || now - Date.parse(call.at) > 170 * 86_400_000) return null;
  const rank: Record<string, number> = { revenue: 6, margin: 5, ebitda: 5, volume: 4, orders: 6, capex: 3 };
  const best = call.outlook.flatMap((o) => {
    const text = inPlainWords(o.text), figure = figureOf(o), moved = o.change === "raised" || o.change === "cut";
    return text && figure ? [{ o, text, figure, moved, w: (rank[o.metric] ?? 0) + (moved ? 20 : 0) + (/\bFY\d\d\b/.test(text) ? 4 : 0) }] : [];
  }).sort((a, b) => b.w - a.w)[0];
  if (!best) return null;
  const { o, text, figure, moved } = best;
  return { topic: "ahead", pull: moved ? 63 : 46, scene: { kind: "figure", text: figure, way: o.direction === "up" ? 1 : o.direction === "down" ? -1 : 0, ink: "d1", says: text, note: `${moved ? `${o.change === "raised" ? "Raised" : "Lowered"} by management on` : "Management said so on"} its ${monthOf(call.at)} ${call.kind === "call" ? "call" : "presentation"}. A plan, not a promise.` } };
}

/** Every picture there is to choose from. */
export function chaptersOf(f: Facts): Chapter[] {
  const what = [businessChapter(f.filed, f.name, f.lender), placeChapter(f.places)].filter((c): c is Chapter => !!c).sort((a, b) => b.pull - a.pull)[0], results = [quarterChapter(f.filed, f.now), yearsChapter(f.years)].filter((c): c is Chapter => !!c).sort((a, b) => b.pull - a.pull)[0];
  // Lending takes cash and debt by its nature, so a group with a lender in it is not judged by either.
  const lends = f.lender || (f.filed?.seg?.names ?? []).some((n) => /financ|lending|nbfc|insurance|leasing/i.test(n));
  const all = [todayChapter(f.series, f.nifty, f.latest), what, priceChapter(upToNow(f.series, f.latest), f.nifty), results, moneyChapter(f.years, f.lender, f.typical), debtChapter(f.years, lends), cashChapter(f.years, lends), valueChapter(f.pe, f.typical), incomeChapter(f.dividend), costsChapter(f.material), ownersChapter(f), aheadChapter(f.call, f.now)].filter((c): c is Chapter => !!c);
  return all.map((c) => (c.topic === f.lead ? { ...c, pull: c.pull + 100 } : c));
}
/** Four pictures and the answers: its price, its results, and the two things that say most about it. The strongest of them opens. */
export function tell(f: Facts, most = 4): Scene[] {
  const all = chaptersOf(f), kept = all.filter((c) => c.topic === "price" || c.topic === "results"), rest = all.filter((c) => !kept.includes(c)).sort((a, b) => b.pull - a.pull);
  const picked = [...kept, ...rest.slice(0, most - kept.length)], open = picked.reduce<Chapter | null>((a, b) => (!a || b.pull > a.pull ? b : a), null);
  const line = picked.filter((c) => c !== open).sort((a, b) => ORDER.indexOf(a.topic) - ORDER.indexOf(b.topic)), told = open ? [open, ...line] : [];
  const scenes = told.map((c, i) => {
    const was = told[i - 1], pair = was && [was.topic, c.topic].every((t) => t === "price" || t === "results");
    // A price and a profit that went different ways are the most interesting thing about most companies, so the sentence says so.
    return pair && was.mood && c.mood && was.mood !== c.mood ? { ...c.scene, says: `Yet ${small(c.scene.says)}` } : c.scene;
  });
  const end = verdictScene(f.answers);
  return end ? [...scenes, end] : scenes;
}
