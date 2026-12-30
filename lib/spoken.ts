// What Siddhant says over a picture. He is recorded, not made on the spot (docs/VOICE.md), so he
// speaks in whole sentences out of a library that every company shares, with figures rounded the
// way people say them: the picture shows 51.3%, he says "about 50 percent". A figure is always the
// nearest of the sizes listed here, so tomorrow's price needs no new recording. What belongs to one
// company, its name, its businesses, its own plans, is a sentence of its own.
// Pure, so it can be tested. The recorder reads `library()` and the player looks clips up by `clipId`.
import type { Scene } from "./story";

// --- figures as words ------------------------------------------------------------------------
const MONTHS: Record<string, string> = { Jan: "January", Feb: "February", Mar: "March", Apr: "April", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Sept: "September", Oct: "October", Nov: "November", Dec: "December" };
const UNITS: Record<string, string> = { "lakh cr": "lakh crore", cr: "crore", crore: "crore", "lakh crore": "lakh crore", l: "lakh", lakh: "lakh", k: "thousand" };
const plain = (n: string) => n.replace(/,/g, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");

/** ₹, %, Cr and FY written out, for a sentence that is said as it stands. */
export function spoken(text: string): string {
  return text
    .replace(/[−–]/g, "-")
    .replace(/(-?)₹\s?([\d,]+(?:\.\d+)?)(?:\s?(lakh cr|lakh crore|crore|cr|lakh|l|k)\b)?/gi, (_, minus: string, n: string, unit?: string) => `${minus ? "minus " : ""}${plain(n)}${unit ? ` ${UNITS[unit.toLowerCase()]}` : ""} ${plain(n) === "1" && !unit ? "rupee" : "rupees"}`)
    .replace(/(^|[\s(])([+-])(\d[\d,.]*)%/g, (_, before: string, sign: string, n: string) => `${before}${sign === "+" ? "up" : "down"} ${plain(n)} percent`)
    .replace(/(\d(?:\.\d+)?)%?\s?-\s?(\d+(?:\.\d+)?)%/g, "$1 to $2 percent")
    .replace(/(\d)%\+/g, "$1 percent or more").replace(/(\d)%/g, "$1 percent")
    .replace(/\bFY\s?(\d\d)\b/g, "financial year 20$1")
    .replace(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b/g, (_, d: string, m: string) => `${d} ${MONTHS[m]}`)
    .replace(/\s-\s/g, ", ").replace(/\bP\/E\b/g, "price to earnings").replace(/\s*&\s*/g, " and ").replace(/(\d),(?=\d)/g, "$1")
    .replace(/\s+/g, " ").trim();
}

// --- the sizes he has said -------------------------------------------------------------------
const steps = (a: number, b: number, by: number) => Array.from({ length: Math.floor((b - a) / by + 1e-9) + 1 }, (_, i) => a + i * by);
const nearest = (list: readonly number[], v: number) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const PART = [...steps(1, 10, 1), 12, ...steps(15, 95, 5), 98], GROWTH = [...PART, 100, 110, 120, 130, 140, 150, 170, 200, 250, 300, 400];
const TIMES = [2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25];
const PER_HUNDRED = [...PART, 100, 110, 120, 130, 140, 150, 170, 200, 220, 250, 300, 350, 400, 500, 600, 700, 800, 1000, 1200, 1500, 2000];
const PRICE = [...steps(3, 20, 1), 22, 25, 28, ...steps(30, 100, 5), 110, 120, 130, 140, 150, 170, 200, 250, 300, 350, 400];
const GREW_TO = [300, 500, 700, ...steps(1000, 20_000, 500), ...steps(21_000, 30_000, 1000), 35_000, 40_000, 45_000, 50_000, 60_000, 70_000, 80_000, 1e5, 1.5e5, 2e5, 3e5, 5e5];
/** Crores, fine enough that "about" is never more than a few percent off. */
const CRORES = [1, 10, 100, 1000, 10_000, 1e5].flatMap((k) => [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5].map((v) => Math.round(v * k * 10) / 10)).filter((v) => (v >= 10 || v % 1 === 0) && v <= 2e5);
const LOSSES = [1, 10, 100, 1000, 10_000].flatMap((k) => [1, 1.2, 1.5, 1.8, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9].map((v) => Math.round(v * k * 10) / 10)).filter((v) => v >= 10 || v % 1 === 0);
/** Exact while a rupee more or less matters. */
const OF_HUNDRED = [...steps(1, 40, 1), ...steps(45, 95, 5), 98], roughly = (v: number) => (v > 40 ? `about ${v}` : String(v));
const crores = (v: number) => (v >= 1e5 ? `${v / 1e5} lakh crore rupees` : v === 1 ? "1 crore rupees" : `${v} crore rupees`);
const rupees = (v: number) => (v >= 1e5 ? `${v / 1e5} lakh rupees` : `${v} rupees`);
const upTo = (n: number, from = 1) => steps(from, n, 1);

type Say = ((v: number) => string) & { all: string[] };
/** A sentence with one figure in it, recorded in every size of the list. */
const say = (list: readonly number[], text: (v: number) => string): Say => Object.assign((v: number) => text(nearest(list, v)), { all: list.map(text) });
/** The same for a figure that changes once a year or so: recorded only in the sizes the stories have. */
const slow = (list: readonly number[], text: (v: number) => string): Say => Object.assign(say(list, text), { all: [] as string[] });

const S = {
  rose: say(GROWTH, (v) => `The price rose about ${v} percent in a year.`),
  fell: say(PART, (v) => `The price fell about ${v} percent in a year.`),
  roseSince: say(GROWTH, (v) => `The price rose about ${v} percent since the day shown here.`),
  fellSince: say(PART, (v) => `The price fell about ${v} percent since the day shown here.`),
  became: say(TIMES, (v) => `The price became about ${v} times as high.`),
  lostPrice: say(steps(55, 95, 5), (v) => `It lost about ${v} percent of its price.`),
  up: say(GROWTH, (v) => `It is up about ${v} percent.`),
  down: say(PART, (v) => `It is down about ${v} percent.`),
  peak: say(steps(30, 90, 5), (v) => `It climbed, then fell about ${v} percent from its peak.`),
  trough: say(GROWTH.filter((v) => v >= 45), (v) => `It sank, then rose about ${v} percent from its lowest.`),
  tenThousand: say(GREW_TO, (v) => `10000 rupees then would be about ${rupees(v)} now, before dividends.`),
  jumped: say(upTo(20, 5), (v) => `It jumped about ${v} percent in a single day.`),
  dropped: say(upTo(20, 5), (v) => `It fell about ${v} percent in a single day.`),
  quarterRose: say(GROWTH.filter((v) => v >= 25), (v) => `Last quarter's profit rose about ${v} percent.`),
  quarterFell: say(PART.filter((v) => v >= 25), (v) => `Last quarter's profit fell about ${v} percent.`),
  quarterTimes: say(TIMES.filter((v) => v >= 3 && v <= 10), (v) => `Last quarter's profit was about ${v} times that of a year before.`),
  profit: say(CRORES, (v) => `It made a profit of about ${crores(v)}.`),
  loss: say(LOSSES, (v) => `It made a loss of about ${crores(v)}.`),
  profitBefore: say(CRORES, (v) => `A year before, the profit was about ${crores(v)}.`),
  lossBefore: say(LOSSES, (v) => `A year before, it lost about ${crores(v)}.`),
  profitUp: say(GROWTH.filter((v) => v >= 5), (v) => `Yearly profit grew by about ${v} percent over these years.`),
  profitTimes: say(TIMES, (v) => `Yearly profit grew to about ${v} times what it was.`),
  profitDown: say(PART.filter((v) => v >= 5), (v) => `Yearly profit shrank by about ${v} percent over these years.`),
  salesUp: slow(GROWTH.filter((v) => v >= 5), (v) => `Yearly sales grew by about ${v} percent over these years.`),
  salesTimes: slow(TIMES, (v) => `Yearly sales grew to about ${v} times what they were.`),
  salesDown: slow(PART.filter((v) => v >= 5), (v) => `Yearly sales shrank by about ${v} percent over these years.`),
  yearDrop: say(steps(30, 95, 5), (v) => `Profit fell by about ${v} percent in its latest year.`),
  growing: slow(TIMES, (v) => `Sales are about ${v} times what they were, with no profit yet.`),
  firstProfit: slow([3, 4, 5], (v) => `Its latest year brought its first profit in ${v} years.`),
  best: slow([3, 4, 5], (v) => `Its latest year was its best in ${v}.`),
  partGrew: say(GROWTH.filter((v) => v >= 15), (v) => `That part grew about ${v} percent in a year.`),
  keeps: slow(OF_HUNDRED, (v) => `Out of every 100 rupees of sales, it keeps ${roughly(v)}.`),
  keptBefore: slow(OF_HUNDRED, (v) => `The year before, it kept ${roughly(v)}.`),
  usualKeeps: slow(OF_HUNDRED, (v) => `The middle company in the same line of work keeps ${roughly(v)}.`),
  ownMoney: slow(upTo(40), (v) => `Of every 100 rupees it works with, ${v} ${v === 1 ? "is" : "are"} its shareholders' own.`),
  loses: slow(PER_HUNDRED, (v) => `For every 100 rupees it sold, it lost about ${v}.`),
  lostBefore: slow(PER_HUNDRED, (v) => `The year before, it lost about ${v}.`),
  cutDebt: slow(steps(50, 95, 5), (v) => `It cut its debt by about ${v} percent.`),
  debtTimes: slow(TIMES, (v) => `Its debt grew to about ${v} times what it was.`),
  owes: slow(PER_HUNDRED, (v) => `It owes about ${v} rupees for every 100 rupees of its shareholders' money.`),
  owedBefore: slow(PER_HUNDRED, (v) => `Some years ago it was about ${v}.`),
  littleCash: slow(PART.filter((v) => v <= 60), (v) => `Of every 100 rupees of profit, only about ${v} came in as cash.`),
  muchCash: slow([190, 200, 220, 250, 300, 350, 400, 500, 600], (v) => `For every 100 rupees of profit, about ${v} came in as cash.`),
  buyer: say(PRICE, (v) => `A buyer pays about ${v} rupees for each rupee it earns in a year.`),
  usualBuyer: say(PRICE, (v) => `For the middle company in the same line of work, it is about ${v}.`),
  dividend: say(steps(300, 1400, 50), (v) => `10000 rupees of its shares paid about ${v} rupees in dividends.`),
  promoters: slow(upTo(99), (v) => `Its promoters own ${v} of every 100 shares.`),
  government: slow(upTo(99, 26), (v) => `The government owns ${v} of every 100 shares.`),
  bought: say([1, 2, 3, 4, 5, 6, 8, 10, 15, 20], (v) => `Its promoters bought about ${v} percent more of it.`),
  sold: say([1, 2, 3, 4, 5, 6, 8, 10, 15, 20], (v) => `Its promoters sold about ${v} percent of it.`),
  foreignMore: say(OF_HUNDRED, (v) => `Foreign institutions own ${roughly(v)} of every 100 shares, more than before.`),
  foreignLess: say(OF_HUNDRED, (v) => `Foreign institutions own ${roughly(v)} of every 100 shares, less than before.`),
  foreignMost: say(OF_HUNDRED.filter((v) => v >= 20), (v) => `Foreign institutions own the most, ${roughly(v)} of every 100 shares.`),
  indianMost: say(OF_HUNDRED.filter((v) => v >= 20), (v) => `Indian institutions own the most, ${roughly(v)} of every 100 shares.`),
};

const crore = (s: string) => { const m = s.match(/([\d,.]+) ?(lakh Cr|Cr|L|K)?/), v = Number(m?.[1].replace(/,/g, "")); return v * ({ "lakh Cr": 1e5, Cr: 1, L: 0.01, K: 0.0001 }[m?.[2] ?? ""] ?? 1e-7); };
const small = (s: string) => s.replace(/^[A-Z](?=[a-z]|\s)/, (c) => c.toLowerCase()), big = (s: string) => s.replace(/^[a-z]/, (c) => c.toUpperCase());
const change = (from: string, to: string) => { const a = crore(from), b = crore(to); return { times: b / a, by: Math.abs(b / a - 1) * 100 }; };
const none = () => [];

/** Its place in a list: the top three by number, the rest by where they stand. */
const place = (at: number, of: number) => (at <= 3 ? `It is the ${["largest", "second largest", "third largest"][at - 1]}` : at <= of / 3 ? "It is one of the larger names" : at > (of * 2) / 3 ? "It is one of the smaller names" : "It is a middle sized name");
const most = (n: number) => (n >= 93 ? "Nearly all" : n >= 70 ? "Most" : n >= 55 ? "More than half" : n >= 45 ? "About half" : n >= 38 ? "About 40 percent" : n >= 30 ? "About a third" : n >= 21 ? "About a quarter" : "The most");
/** A heading run together by whoever filed it is not a name anyone can say. */
const sayable = (name: string) => name.split(/[\s-]+/).every((w) => w.length <= 18);

/** The sentences of a picture and what he says for them. The first that fits is used; anything else is said as it stands. */
const RULES: [RegExp, (...m: string[]) => string[]][] = [
  // For the eye only.
  [/^(Each dot is|Filed for|\S+ accounts$|The dots are|Its (sales|income) by business|Its shareholders' money beside|In a year$|Counted over|In .*, one earned )/, none],
  [/^.+ (earned|lost) ₹[\d,.]+ (lakh )?(Cr|L)$/, none],
  // The market's year.
  [/^The Nifty 50 (rose|fell) ([\d.]+)% in (\d{4})( so far)?$/, (way, n, year, yet) => [`The Nifty 50 ${way} about ${nearest(GROWTH, +n)} percent in ${year}${yet ?? ""}.`]],
  [/^The Nifty 50 (rose|fell|hardly moved)/, none],
  [/^Of every 100 companies, (\d+) (rose|fell)$/, (n, way) => [`Of every 100 companies, about ${nearest(PART, +n)} ${way}.`]],
  [/^(\d+) of every 100 did better than the Nifty 50$/, (n) => [`About ${nearest(PART, +n)} of every 100 did better than the Nifty 50.`]],
  [/^(\d+) (?:company|companies) doubled, (\d+) halved$/, (a, b) => [`${big(tens(+a))} companies doubled, and ${tens(+b)} halved.`]],
  // Its latest day.
  [/^It (jumped|fell) ([\d.]+)% on /, (way, n) => [way === "jumped" ? S.jumped(+n) : S.dropped(+n)]],
  [/^Its biggest one-day (rise|fall) (in a year|since)/, (way, when) => [`Its biggest one-day ${way} in ${when === "since" ? "months" : "a year"}.`]],
  // Its price.
  [/^The price (rose|fell) ([\d.]+)% (in a year|since)/, (way, n, when) => [(when === "since" ? (way === "rose" ? S.roseSince : S.fellSince) : way === "rose" ? S.rose : S.fell)(+n)]],
  [/^The price is about where it was (a year ago)?/, (year) => [year ? "The price is about where it was a year ago." : "The price is about where it began."]],
  [/^The price became ([\d.]+) times as high/, (n) => [S.became(+n)]],
  [/^The price (doubled|halved) (in a year)?/, (what, year) => [`The price ${what}${year ? " in a year" : ""}.`]],
  [/^It lost ([\d.]+)% of its price/, (n) => [S.lostPrice(+n)]],
  [/^The price is near its (highest|lowest) (in a year|yet), (?:up|down) ([\d.]+)%$/, (end, when, n) => [`The price is near its ${end} ${when}.`, end === "highest" ? S.up(+n) : S.down(+n)]],
  [/^It climbed to .*, then fell ([\d.]+)%$/, (n) => [S.peak(+n)]],
  [/^It sank to .*, then rose ([\d.]+)%$/, (n) => [S.trough(+n)]],
  [/^₹10,000 then would be ₹([\d,]+) now/, (n) => [S.tenThousand(+n.replace(/,/g, ""))]],
  // Its latest quarter.
  [/^Last quarter's profit (rose|fell) ([\d.]+)%$/, (way, n) => [way === "rose" ? S.quarterRose(+n) : S.quarterFell(+n)]],
  [/^Last quarter's profit was ([\d.]+) times/, (n) => [S.quarterTimes(+n)]],
  [/^Last quarter's profit went from/, () => ["Last quarter's profit grew more than ten times over."]],
  [/^It lost ₹.* last quarter$/, () => ["It made a loss last quarter."]],
  [/^Its loss (shrank|grew) to .* last quarter$/, (way) => [`Its loss ${way} last quarter.`]],
  [/^\w+ to \w+ brought a (profit|loss) of (₹.*), against (?:a (profit|loss) of )?(₹.*) a year before$/, (now, a, was, b) => [now === "loss" ? S.loss(crore(a)) : S.profit(crore(a)), was === "loss" ? S.lossBefore(crore(b)) : S.profitBefore(crore(b))]],
  // Its years.
  [/^Yearly (profit|sales) (grew|shrank) from (₹.*) to (₹.*)$/, (what, way, a, b) => { const c = change(a, b), of = what === "profit"; return [way === "shrank" ? (of ? S.profitDown : S.salesDown)(c.by) : c.times > 28 ? `Yearly ${what} grew many times over.` : c.times >= 2 ? (of ? S.profitTimes : S.salesTimes)(c.times) : (of ? S.profitUp : S.salesUp)(c.by)]; }],
  [/^Yearly (profit|sales) (?:is|are) about what/, (what) => [`Yearly ${what} ${what === "profit" ? "has" : "have"} hardly changed over these years.`]],
  [/^Yearly profit is ([\d.]+) times what/, (n) => [+n > 28 ? "Yearly profit grew many times over." : S.profitTimes(+n)]],
  [/^It lost (₹.*) in (?:FY\d\d|\d{4})$/, (a) => ["Its latest year ended in a loss.", S.loss(crore(a))]],
  [/^From a loss in .* to a profit of (₹.*)$/, (a) => ["It went from a loss to a profit.", S.profit(crore(a))]],
  [/far above any year before, so look for a one-off gain$/, () => ["Its latest profit is far above any year before, so look for a one-off gain."]],
  [/^In (?:FY\d\d|\d{4}) it was more than it earned before tax$/, () => ["Its latest profit was more than it earned before tax."]],
  [/^Profit was .*, helped by a one-off$/, () => ["Its latest profit was helped by a one-off."]],
  [/^It was more than it earned before tax in/, () => ["It was more than it earned before tax, so part of it did not come from everyday business."]],
  [/^Profit was .*, without last year's one-off gain$/, () => ["Its latest profit is without last year's one-off gain."]],
  [/^The ₹.* was more than it earned before tax/, () => ["That gain did not come from everyday business."]],
  [/ was its first profit in (\d) years$/, (n) => [S.firstProfit(+n)]],
  [/^Its profit has (grown|shrunk) every year since/, (way) => [`Its profit has ${way} in every year shown here.`]],
  [/ was its best year in (\d), with (₹.*) of profit$/, (n, a) => [S.best(+n), S.profit(crore(a))]],
  [/^Profit fell from (₹.*) to (₹.*) in a year$/, (a, b) => [S.yearDrop(change(a, b).by)]],
  [/^Sales are ([\d.]+) times what they were/, (n) => [S.growing(+n)]],
  // What it does and where it stands.
  [/^It is the (?:(\d+)\w\w )?largest of (\d+) (?:listed companies of the (.+) group|on our (.+) list|(.+))$/, (at, of, group, theme, work) => [`${place(+(at ?? 1), +of)} ${group ? `in the ${group} group` : theme ? `on our ${theme} list` : `among ${spoken(work)}`}.`]],
  [/^₹(\d+) of every ₹100 (it sells|of its income) comes from (.+)$/, (n, of, name) => (sayable(name) ? [`${most(+n)} of its ${of === "it sells" ? "sales come" : "income comes"} from ${spoken(name)}.`] : [])],
  [/^(.+): ₹\d+ of every ₹100 of (sales|income), but ₹\d+ of the profit$/, (name, of) => (sayable(name) ? [`Its profit leans on ${spoken(small(name))} far more than its ${of} ${of === "sales" ? "do" : "does"}.`] : [])],
  [/^That part grew ([\d.]+)% in a year$/, (n) => [S.partGrew(+n)]],
  [/^Growing fastest: (.+), up [\d.]+% in a year$/, (name) => (sayable(name) ? [`The part growing fastest is ${spoken(name)}.`] : [])],
  // What it keeps.
  [/^Of every ₹100 it sold in .*, it kept ₹(\d+)$/, (n) => [S.keeps(+n)]],
  [/^It keeps ₹(\d+) of every ₹100 it sells, (?:(about double)|[\d.]+ times) the usual$/, (n, two) => [S.keeps(+n), `That is ${two ? "about double" : "several times"} the usual.`]],
  [/^It keeps ₹(\d+) of every ₹100 it sells, where/, (n) => [S.keeps(+n), "That is less than usual."]],
  [/^The middle company in .+ keeps ₹(\d+)$/, (n) => [S.usualKeeps(+n)]],
  [/^The year before it was ₹(\d+)$/, (n) => [S.keptBefore(+n)]],
  [/^Of every ₹100 it works with, ₹(\d+) is/, (n) => [S.ownMoney(+n)]],
  [/^For every ₹100 it sold in .*, it lost ₹(\d+)$/, (n) => [S.loses(+n)]],
  [/^The year before it lost ₹(\d+)$/, (n) => [S.lostBefore(+n)]],
  // What it owes, and the cash.
  [/^It has paid off nearly all its debt/, () => ["It has paid off nearly all its debt."]],
  [/^It cut its debt from (₹.*) to (₹.*)$/, (a, b) => [S.cutDebt(change(a, b).by)]],
  [/^Its debt grew from (₹.*) to (₹.*)$/, (a, b) => { const c = change(a, b); return [c.times > 28 ? "It used to owe next to nothing." : S.debtTimes(c.times)]; }],
  [/^It (?:now )?owes ₹(\d+) for every ₹100 of (?:its shareholders' money|its own)$/, (n) => [S.owes(+n)]],
  [/^In (?:FY\d\d|\d{4}) it was ₹(\d+)$/, (n) => [S.owedBefore(+n)]],
  [/^It reported ₹.* of profit, but no cash came in$/, () => ["It reported a profit, but no cash came in."]],
  [/^Of every ₹100 of profit, only ₹(\d+) came in as cash$/, (n) => [S.littleCash(+n)]],
  [/^For every ₹100 of profit, ₹(\d+) came in as cash$/, (n) => [S.muchCash(+n)]],
  // What it costs and pays.
  [/^A buyer pays ₹(\d+) for each ₹1/, (n) => [S.buyer(+n)]],
  [/^For the middle company in .+ it is ₹(\d+)$/, (n) => [S.usualBuyer(+n)]],
  [/^₹10,000 of its shares paid about ₹(\d+) in dividends$/, (n) => [S.dividend(+n)]],
  [/^(.+) (rose|fell) \d+% in three months$/, (what, way) => [`${what} got ${way === "rose" ? "dearer" : "cheaper"} in three months.`]],
  [/^(Lowers|Adds to|Takes away from) /, (_) => []],
  // Who owns it.
  [/^Its promoters own (\d+) of every 100 shares, the usual limit$/, () => ["Its promoters own 75 of every 100 shares, the usual limit."]],
  [/^(?:Its promoters|Together they) own (\d+)(?: of every 100 shares)?$/, (n) => [S.promoters(+n)]],
  [/^The government owns (\d+)/, (n) => [S.government(+n)]],
  [/^Its promoters (bought|sold) (?:another )?([\d.]+)% of it$/, (way, n) => [+n < 0.75 ? `Its promoters ${way === "bought" ? "bought a little more of it" : "sold a little of it"}.` : way === "bought" ? S.bought(+n) : S.sold(+n)]],
  [/^Foreign institutions went from (\d+) to (\d+) of every 100 shares$/, (a, b) => [+b > +a ? S.foreignMore(+b) : S.foreignLess(+b)]],
  [/^(Foreign|Indian) institutions own the most, (\d+) of every 100 shares$/, (who, n) => [who === "Foreign" ? S.foreignMost(+n) : S.indianMost(+n)]],
  [/^In .*, (promoters|foreign institutions|[iI]ndian institutions) held (\d+), now (\d+)$/, (who, a, b) => [`${who === "promoters" ? "Its promoters" : big(who)} hold ${+b > +a ? "more" : "less"} than they did.`]],
  [/^Hardly anything has changed hands/, () => ["Hardly anything has changed hands of late."]],
  [/^(.+) owns [\d.]+% of it, by its latest filing$/, (who) => [`${who} owns a part of it.`]],
  // What it plans.
  [/^(Raised|Lowered) by management on its \w+ (call|presentation)$/, (way, where) => [`Management ${way.toLowerCase()} it on its latest ${where}.`]],
  [/^Management said so on its \w+ (call|presentation)$/, (where) => [`Management said so on its latest ${where}.`]],
];
/** 41 companies, said as "about 40". Few enough to count are counted. */
const tens = (n: number) => (n === 0 ? "none" : n < 20 ? String(n) : `about ${n < 200 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50}`);
/** What an effect on costs is called once it follows a sentence of his. */
const EFFECT = /^(Lowers|Adds to|Takes away from) /;

/** What he says for one sentence of a picture: nothing, one sentence of his own, or two. */
export function said(sentence: string): string[] {
  const yet = /^Yet /.test(sentence), text = (yet ? big(sentence.slice(4)) : sentence).trim().replace(/\.$/, "");
  if (!/[a-z0-9]/i.test(text)) return [];
  if (EFFECT.test(text)) return [`That ${small(text)}.`];
  const before = yet ? ["But that is only half the story."] : [];
  for (const [shape, to] of RULES) { const m = text.match(shape); if (m) return [...before, ...to(...m.slice(1))]; }
  return [...before, `${spoken(text)}.`];
}
const sentences = (text: string) => text.match(/[^.!?]+(?:\.\d[^.!?]*)*[.!?]*/g) ?? [];

const NUMBER = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
const joined = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
const ask = (q: string) => small(q.replace(/\?$/, ""));
const checks = (fine: number, of: number) => `${NUMBER[fine]} of our ${NUMBER[of].toLowerCase()} checks ${fine === 1 ? "looks" : "look"} fine.`;
/** Up to three are named. More than that is a list for the eye. */
const closer = (list: string[]) => (list.length > 3 ? "Several of them are worth a closer look." : `Worth a closer look: ${joined(list.map(ask))}.`);
const RULED = "These are fixed rules, not advice.";

/** How a company's story begins. */
export const introOf = (name: string, work?: string) => [`This is the story of ${spoken(name.replace(/\s*\([^)]*\)/g, ""))}.`, ...(work ? [`Its line of work: ${small(work).replace(/ - /g, ", ").replace(/\s*\/\s*/g, " and ")}.`] : [])].join("\n");
export const YEAR_INTRO = (year: number) => `This is how ${year} went for Indian shares.`;
/** What is said over one picture, a sentence at a time. `intro` is one sentence to a line. */
export function script(scene: Scene, intro?: string): string[] {
  const out = intro ? intro.split("\n") : [];
  if (scene.kind === "verdict") {
    const look = scene.answers.filter((a) => a.good === false).map((a) => a.question);
    return [...out, checks(scene.answers.filter((a) => a.good === true).length, scene.answers.length), ...(look.length ? [closer(look)] : []), RULED];
  }
  out.push(...sentences(scene.says).flatMap(said));
  if (scene.kind === "list") out.push(...scene.rows.slice(0, 3).map((r) => { const n = Number(r.value.replace(/[^\d.]/g, "")); return `${spoken(r.name)}, ${/^[-−]/.test(r.value) ? "down" : "up"} about ${n < 100 ? nearest(PART, n) : Math.round(n / 10) * 10} percent.`; }));
  return [...out, ...sentences(scene.note).flatMap(said)];
}

const either = (words: string[], text: (w: string) => string) => words.map(text);
/** Sentences without a figure that a story may need any day, whether or not one has them now. */
const FIXED = [
  ...either(["rise", "fall"], (w) => `Its biggest one-day ${w} in months.`), ...either(["rise", "fall"], (w) => `Its biggest one-day ${w} in a year.`), "A big day for one share.", "But that is only half the story.",
  ...either(["highest", "lowest"], (w) => `The price is near its ${w} in a year.`), ...either(["highest", "lowest"], (w) => `The price is near its ${w} yet.`), ...either(["doubled", "halved"], (w) => `The price ${w} in a year.`), ...either(["doubled", "halved"], (w) => `The price ${w}.`), "The price is about where it was a year ago.", "The price is about where it began.", "It split off part of its business that day.",
  ...either(["doubled", "halved", "grew more than ten times over"], (w) => `Last quarter's profit ${w}.`), "It made a loss last quarter.", "It is making money again.", ...either(["shrank", "grew"], (w) => `Its loss ${w} last quarter.`), "Part of it is a one-off item.",
  "Its latest year ended in a loss.", "It went from a loss to a profit.", "Yearly profit has hardly changed over these years.", ...either(["grown", "shrunk"], (w) => `Its profit has ${w} in every year shown here.`), "Its latest profit was helped by a one-off.", "It made a loss in one of these years.",
  ...either(["about double", "several times"], (w) => `That is ${w} the usual.`), "That is less than usual.", "The year before it was the same.", "The year before it made a loss.", "The year before it made a profit.", "Its costs were higher than what it earned.",
  "The price already counts on growth.", "The market expects less of it, rightly or not.", "It has no promoter.", "It reported a profit, but no cash came in.", "It has paid off nearly all its debt.",
  ...["Its promoters", "Foreign institutions", "Indian institutions"].flatMap((who) => either(["more", "less"], (w) => `${who} hold ${w} than they did.`)), "Hardly anything has changed hands of late.", "Its promoters bought a little more of it.", "Its promoters sold a little of it.",
  ...["call", "presentation"].flatMap((where) => either(["raised it", "lowered it", "said so"], (w) => `Management ${w} on its latest ${where}.`)),
];
/** Every sentence that has a figure in it or belongs to the six answers, in every size it can take. The rest is found by reading the stories (scripts/voice/plan.mts). */
export function library(questions: readonly string[]): string[] {
  const pairs = questions.flatMap((a, i) => [[a], ...questions.slice(i + 1).flatMap((b, j) => [[a, b], ...questions.slice(i + j + 2).map((c) => [a, b, c])])]);
  return [...new Set([...Object.values(S).flatMap((s) => s.all), ...FIXED, ...[5, 6, 7].flatMap((of) => upTo(of, 0).map((n) => checks(n, of))), ...pairs.map(closer), closer(["", "", "", ""]), RULED])];
}

// --- clips -----------------------------------------------------------------------------------
/** The name of a sentence's recording: 53 bits of it (cyrb53), so the page can work it out by itself. */
export function clipId(line: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < line.length; i++) { const c = line.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/** The breath between two sentences, in milliseconds. */
export const BREATH = 260;
/** How long he takes over some sentences, in milliseconds. `lengths` holds the recordings' own, in tenths of a second; without it, a guess that only paces the bar. */
export const takes = (lines: string[], lengths?: Record<string, number> | null) => lines.reduce((ms, l) => { const tenths = lengths?.[clipId(l)]; return ms + BREATH + (tenths ? tenths * 100 : l.length * 68 + 250); }, 0);
