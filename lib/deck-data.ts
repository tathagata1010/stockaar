// Today's pool of cards, made from the data the site already has. The same for every visitor.
// Guesses are about business results, funds, sums and the market as a whole. None is about what
// a share price will do, and nothing can be won: SEBI does not allow games on live prices.
import { getConcalls } from "./concalls";
import type { Bar, Card } from "./deck";
import type { Ink } from "./dots";
import { getFundBook } from "./funds/data";
import { ahead, groupList } from "./funds/view";
import { getFutures } from "./futures-days";
import { betsSay, betsView } from "./futures-view";
import { bandOf, returnsOf } from "./index-days";
import { indexHref } from "./index-links";
import { biggestMoves, getInvestors } from "./investors";
import { getPair } from "./links-data";
import { getIndexFile } from "./market-days";
import { moodView, rotationView } from "./market-view";
import { getMaterials, MATERIALS } from "./materials";
import { SYMBOL_META_BY_SYMBOL } from "./nse-symbols";
import { indianDay } from "./riddle";
import { getRiddle } from "./riddle-data";
import { getScanData } from "./scan-data";
import { findScan } from "./scans";
import { emi } from "./calc/sums";
import { sipFutureValue } from "./calculators";
import { seedOf } from "./taste";
import { verdict } from "./track-record";
import { twelveOf } from "./twelve";
import { getVolumeView } from "./volume-store";
import { getWorld } from "./world";

const stock = (s: string, hash = "") => `/stock/${encodeURIComponent(s)}${hash}`;
const nameOf = (s: string) => SYMBOL_META_BY_SYMBOL[s]?.name ?? s;
const attempt = async (work: () => Promise<Card[]>): Promise<Card[]> => { try { return await work(); } catch { return []; } };
const share = (n: number, of: number) => Math.round((n / of) * 100);
const pct = (v: number) => `${Math.abs(v) >= 10 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(1)}%`;
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
const short = (n: string) => n.replace(/^Nifty (India )?/, "");

/** What ₹100 became, twice, with the dots in proportion and the larger at sixty. */
function worths(a: { v: number; small: string; ink: Ink }, b: { v: number; small: string; ink: Ink }): [Bar, Bar] {
  const top = Math.max(a.v, b.v), bar = (x: typeof a): Bar => ({ n: Math.max(1, Math.round((x.v / top) * 60)), big: `₹${Math.round(x.v).toLocaleString("en-IN")}`, small: x.small, ink: x.ink });
  return [bar(a), bar(b)];
}
/** Pairs from a list, no two alike from one day to the next. */
function pairs<T>(list: T[], many: number, seed: string, fits: (a: T, b: T) => boolean): [T, T][] {
  const out: [T, T][] = [], used = new Set<T>(), order = list.map((x, i) => ({ x, k: seedOf(`${seed}${i}`) })).sort((a, b) => a.k - b.k).map((o) => o.x);
  for (const a of order) { if (out.length >= many) break; if (used.has(a)) continue; const b = order.find((o) => o !== a && !used.has(o) && fits(a, o)); if (b) { out.push([a, b]); used.add(a); used.add(b); } }
  return out;
}

/** The same function the calculators use, so a card and the page it opens never disagree. */
const fv = (monthly: number, rate: number, years: number) => sipFutureValue({ monthly, lumpsum: 0, annualRatePct: rate, years, stepUpPct: 0 }).value;

/** Sums that hold on any day. Each figure is worked out here, never typed in. */
export function sums(): Card[] {
  const months = 240, paid = emi(5_000_000, 8.5, months) * months, sip = fv(10_000, 12, 20), late = fv(10_000, 12, 25), early = fv(10_000, 12, 35), fd = 100 * ((1 + 0.07 * (1 - 0.312)) / 1.06) ** 10, twice = Math.log(2) / Math.log(1.12);
  const c = (id: string, rest: Omit<Card, "id" | "to">): Card => ({ id: `calc:${id}`, to: "calculators", ...rest });
  return [
    c("loan", { ask: "A 20-year home loan at 8.5%. Of every ₹100 you pay back, how much is interest?", play: { kind: "share", of: 100, truth: share(paid - 5_000_000, paid), yes: "Interest", no: "The loan itself" }, says: `₹50 lakh borrowed means ₹${(paid / 1e7).toFixed(2)} crore paid back.`, href: "/calculators/emi", open: "Try your own loan" }),
    c("sip", { ask: "₹10,000 a month for 20 years at 12%. Of every ₹100 at the end, how much is growth?", play: { kind: "share", of: 100, truth: share(sip - 2_400_000, sip), yes: "Growth", no: "What you put in" }, says: "Most of it arrives in the last few years. The 12% is assumed, not promised.", href: "/tools/sip-calculator", open: "Try your own SIP" }),
    c("inflation", { ask: "Prices rise 6% a year. In 15 years, how much of today's ₹100 of shopping will ₹100 still buy?", play: { kind: "share", of: 100, truth: Math.round(100 / 1.06 ** 15), yes: "Still buys", no: "Lost to rising prices" }, says: "This is why money left idle shrinks without a single rupee leaving.", href: "/calculators/inflation", open: "Try any amount" }),
    c("fees", { ask: "A fund charges 1.5% a year. After 20 years at 12%, how much of every ₹100 has gone in charges?", play: { kind: "share", of: 100, truth: Math.round((1 - (1.105 / 1.12) ** 20) * 100), yes: "Gone in charges", no: "Still yours" }, says: "A small yearly charge is taken from everything, every year.", href: "/calculators/fund-fees", open: "Work out your fund" }),
    c("climb", { ask: "A share falls by half. How much must it rise to be back where it was?", play: { kind: "pick", options: ["50%", "100%"], right: 1, bars: [{ n: 30, big: "₹50", small: "Left after the fall", ink: "down" }, { n: 30, big: "₹50", small: "Still to climb", ink: "soft" }] }, says: "It has to double. The deeper the fall, the steeper the way back.", href: "/calculators/recover-a-loss", open: "Try any fall" }),
    c("early", { ask: "Two friends save ₹10,000 a month until 60, at 12%. One starts at 25, the other at 35. How much more does the first one get?", play: { kind: "pick", options: ["About double", "Over three times"], right: early / late > 3 ? 1 : 0, bars: [{ n: Math.round((late / early) * 60), big: `₹${(late / 1e7).toFixed(1)} crore`, small: "Starts at 35", ink: "d1" }, { n: 60, big: `₹${(early / 1e7).toFixed(1)} crore`, small: "Starts at 25", ink: "d2" }] }, says: `Ten years earlier, ${(early / late).toFixed(1)} times the money.`, href: "/calculators/cost-of-waiting", open: "What waiting costs you" }),
    c("fd", { ask: "A fixed deposit pays 7%, you pay 30% tax, and prices rise 6%. After ten years, does your money buy more?", play: { kind: "pick", options: ["Yes, more", "No, less"], right: fd > 100 ? 0 : 1, bars: worths({ v: 100, small: "Buys today", ink: "d1" }, { v: fd, small: "Buys in ten years", ink: "down" }) }, says: "After tax the deposit grows slower than prices. Safe and growing are not the same.", href: "/calculators/fixed-deposit", open: "Try your own deposit" }),
    c("double", { ask: "At 12% a year, how long does money take to double?", play: { kind: "pick", options: ["About 6 years", "About 9 years"], right: 0, bars: [{ n: 30, big: "₹1 lakh", small: "Today", ink: "d1" }, { n: 60, big: "₹2 lakh", small: `After ${twice.toFixed(1)} years`, ink: "d2" }] }, says: "Divide 72 by the yearly rate for a quick answer.", href: "/calculators/compound-interest", open: "Try any rate" }),
  ];
}

export async function getPool(now = Date.now()): Promise<Card[]> {
  const today = indianDay(now), month = today.slice(0, 7);
  const lists = await Promise.all([
    attempt(async () => {
      const data = await getScanData();
      if (!data) return [];
      const rows = Object.values(data.results.rows).filter((r) => r.mc).sort((a, b) => b.mc! - a.mc!), tech = Object.values(data.snap.rows), long = tech.filter((t) => t.sma200 !== null), traded = rows.filter((r) => r.d), at = day(new Date(data.snap.asOf + 19_800_000).toISOString().slice(0, 10));
      const latest = rows.map((r) => r.q).filter((q): q is string => !!q).sort().at(-1), season = rows.filter((r) => r.q && r.q === latest && r.ey !== null), out: Card[] = [];
      const breadth = (id: string, ask: string, n: number, of: number, yes: string, no: string, says: string) => { if (of > 100) out.push({ id: `market:${id}:${today}`, to: "market", ask, play: { kind: "share", of: 100, truth: share(n, of), yes, no }, says, href: "/market", open: "See market health" }); };
      breadth("200", "Of every 100 companies, how many trade above their average price of the past 200 days?", long.filter((t) => t.close > t.sma200!).length, long.length, "Above it", "Below it", `Counted over ${long.length} companies on ${at}. Above half means most of the market is in a long rise.`);
      breadth("day", "Of every 100 stocks, how many rose in the latest session?", traded.filter((r) => r.d! > 0).length, traded.length, "Rose", "Fell", `Out of ${traded.length} stocks, on ${at}. The index can rise on a day when most stocks fall.`);
      breadth("fall", "How many of every 100 stocks are 30% or more below their high of the past year?", tech.filter((t) => t.gapFromHigh >= 30).length, tech.length, "Down 30% or more", "Closer to their high", `Counted on ${at}. A calm index often hides this.`);
      if (season.length > 60) out.push({ id: `results:season:${latest}`, to: "results", ask: "Of every 100 companies, how many earned more profit than a year ago?", play: { kind: "share", of: 100, truth: share(season.filter((r) => r.ey! > 0).length, season.length), yes: "Profit grew", no: "Profit shrank" }, says: `From ${season.length} companies, for the quarter that ended on ${day(latest!)}.`, href: "/results", open: "See who grew" });
      // A year-ago profit of close to nothing makes any change look enormous, so those are left out.
      for (const r of rows.filter((x) => x.q && x.ey !== null && Math.abs(x.ey) >= 5 && x.ey > -85 && x.ey < 150).slice(0, 44)) out.push({
        id: `results:${r.s}:${r.q}`, to: "results", s: [r.s], sec: r.sec, ask: `Did ${r.n} earn more or less than a year ago?`,
        play: { kind: "pick", options: ["More", "Less"], right: r.ey! > 0 ? 0 : 1, bars: worths({ v: 100, small: "A year ago", ink: "soft" }, { v: 100 + r.ey!, small: "Now, for the same quarter", ink: r.ey! > 0 ? "up" : "down" }) },
        says: `Profit ${r.ey! > 0 ? "rose" : "fell"} ${pct(r.ey!)} in the quarter that ended on ${day(r.q!)}.`, href: stock(r.s, "#financials"), open: "See its results",
      });
      for (const [a, b] of pairs(rows.filter((r) => r.ry !== null && r.ry >= 1 && r.ry < 90).slice(0, 160), 14, today.slice(0, 7), (x, y) => x.sec === y.sec && Math.abs(x.ry! - y.ry!) >= 6)) out.push({
        id: `sales:${a.s}-${b.s}:${a.q}`, to: "compare", s: [a.s, b.s], sec: a.sec, ask: "Whose sales grew faster in the latest quarter?",
        play: { kind: "pick", options: [a.n, b.n], faces: [a.s, b.s], right: a.ry! > b.ry! ? 0 : 1, bars: [{ n: Math.max(1, Math.round(a.ry!)), big: `+${pct(a.ry!)}`, small: a.n, ink: "d1" }, { n: Math.max(1, Math.round(b.ry!)), big: `+${pct(b.ry!)}`, small: b.n, ink: "d2" }] },
        says: "A dot for each percent, against the same quarter a year ago. Both are in the same line of work.", href: `/compare/${[a.s, b.s].map(encodeURIComponent).join("-vs-")}`, open: "Compare the two",
      });
      const { record } = data.snap;
      if (record.any) for (const id of ["fresh-52-week-highs", "volume-surge", "golden-cross", "oversold", "strength-leaders"]) {
        const r = record.scans[id], scan = findScan(id);
        if (r && scan) out.push({ id: `scan:${id}:${month}`, to: "scans", ask: `Of every 100 stocks on the list "${scan.name}", how many did better than the Nifty over the next month?`, play: { kind: "share", of: 100, truth: r.beat, yes: "Beat the Nifty", no: "Did not" }, says: verdict(r, record.any), href: `/scans/${id}`, open: "See the list" });
      }
      for (const b of twelveOf(data).slice(0, 6)) out.push({ id: `watch:${b.symbol}:${today}`, to: "watch", s: [b.symbol], ask: `${b.name}, told in under a minute`, play: { kind: "read", face: b.symbol }, says: `${b.why.replace(/\.$/, "")}.`, href: `/watch?s=${encodeURIComponent(b.symbol)}`, open: "Watch its story" });
      return out;
    }),
    attempt(async () => {
      const book = await getFundBook(), list = groupList(book, "shares"), five = ahead(list, 5), plain = list.filter((f) => f.yr[2] !== null && f.yb[2] !== null), out: Card[] = [];
      if (five.of > 60) out.push({ id: `funds:ahead:${month}`, to: "funds", ask: "Of every 100 share funds, how many beat their index over five years, in the direct plan?", play: { kind: "share", of: 100, truth: share(five.ahead, five.of), yes: "Beat it", no: "Did not" }, says: `${five.ahead} of ${five.of} funds. Funds that closed on the way are not counted, which flatters this.`, href: "/funds", open: "See every fund" });
      if (plain.length > 60) out.push({ id: `funds:regular:${month}`, to: "funds", ask: "And in the regular plan, the one distributors sell? How many of every 100 beat their index?", play: { kind: "share", of: 100, truth: share(plain.filter((f) => f.yr[2]! > f.yb[2]!).length, plain.length), yes: "Beat it", no: "Did not" }, says: "The same funds and the same shares. Only the yearly charge is different.", href: "/calculators/fund-fees", open: "What charges take" });
      const grown = (y: number) => 100 * (1 + y / 100) ** 5;
      for (const f of list.filter((x) => x.yd[2] !== null && x.yb[2] !== null && Math.abs(x.yd[2]! - x.yb[2]!) >= 0.7).sort((a, b) => (b.size ?? 0) - (a.size ?? 0)).slice(0, 14)) out.push({
        id: `funds:${f.id}:${month}`, to: "funds", ask: `Did ${f.n} beat its index over five years?`,
        play: { kind: "pick", options: ["Yes", "No"], right: f.yd[2]! > f.yb[2]! ? 0 : 1, bars: worths({ v: grown(f.yb[2]!), small: "₹100 in its index", ink: "soft" }, { v: grown(f.yd[2]!), small: "₹100 in the fund", ink: "d2" }) },
        says: `The fund made ${f.yd[2]!.toFixed(1)}% a year in its direct plan, and its index ${f.yb[2]!.toFixed(1)}%.`, href: `/funds/${f.id}`, open: "See the fund",
      });
      const kinds = book.kinds.filter((k) => k.mid[2] !== null && k.count >= 8 && ["shares", "mixed"].includes(k.group));
      for (const [a, b] of pairs(kinds, 4, month, (x, y) => Math.abs(x.mid[2]! - y.mid[2]!) >= 1.5)) out.push({
        id: `kinds:${a.id}-${b.id}:${month}`, to: "funds", ask: "Which kind of fund made more over five years?",
        play: { kind: "pick", options: [a.name, b.name], right: a.mid[2]! > b.mid[2]! ? 0 : 1, bars: worths({ v: grown(a.mid[2]!), small: `₹100 in ${a.name.toLowerCase()}`, ink: "d1" }, { v: grown(b.mid[2]!), small: `₹100 in ${b.name.toLowerCase()}`, ink: "d2" }) },
        says: `The middle fund of each: ${a.mid[2]!.toFixed(1)}% a year against ${b.mid[2]!.toFixed(1)}%. Five other years could turn it round.`, href: `/funds/category/${a.id}`, open: `See ${a.name.toLowerCase()} funds`.replace("funds funds", "funds"),
      });
      return out;
    }),
    attempt(async () => {
      const all = Object.entries(await getConcalls()).filter(([s, c]) => SYMBOL_META_BY_SYMBOL[s] && c.headline.length).sort((a, b) => b[1].at.localeCompare(a[1].at));
      return all.slice(0, 16).map(([s, c]): Card => ({ id: `call:${s}:${c.at.slice(0, 10)}`, to: "concalls", s: [s], sec: SYMBOL_META_BY_SYMBOL[s]?.sector, ask: `What ${nameOf(s)} told its investors`, play: { kind: "read", face: s }, says: c.headline[0].text, href: stock(s, "#outlook"), open: "Read the call in short" }));
    }),
    attempt(async () => {
      const file = await getIndexFile(), mood = moodView(file).now, out: Card[] = [];
      if (mood) out.push({ id: `mood:${today}`, to: "mood", ask: "Market mood runs from 0, all fear, to 100, all greed. Where is it now?", play: { kind: "share", of: 100, truth: Math.round(mood.score), yes: "Greed", no: "Fear" }, says: `${Math.round(mood.score)} out of 100: ${bandOf(mood.score).name.toLowerCase()}. Five measures go into it.`, href: "/mood", open: "See what drives it" });
      const sectors = rotationView(file).spots.Sectors.map((s) => ({ ...s, y: returnsOf(file, s.slug).y1 })).filter((s) => s.y !== null);
      for (const [a, b] of pairs(sectors, 4, today.slice(0, 7), (x, y) => Math.abs(x.y! - y.y!) >= 10)) out.push({
        id: `sector:${a.slug}-${b.slug}:${month}`, to: "rotation", ask: "Which sector did better over the past year?",
        play: { kind: "pick", options: [short(a.name), short(b.name)], right: a.y! > b.y! ? 0 : 1, bars: worths({ v: 100 + a.y!, small: `₹100 in ${short(a.name)}`, ink: "d1" }, { v: 100 + b.y!, small: `₹100 in ${short(b.name)}`, ink: "d2" }) },
        says: "By their NSE index, before dividends.", href: indexHref(a.y! > b.y! ? a.slug : b.slug), open: "See the sector",
      });
      try { const v = betsView(await getFutures(), file); out.push({ id: `flows:${v.day}`, to: "flows", ask: "Of every 100 bets foreign funds hold on the index, how many are on a rise?", play: { kind: "share", of: 100, truth: v.now, yes: "On a rise", no: "On a fall" }, says: betsSay(v.now, v.others), href: "/flows", open: "See who is buying" }); } catch { /* no futures today */ }
      return out;
    }),
    attempt(async () => {
      const list = (await getMaterials()).filter((m) => m.y1 > -80);
      return pairs(list, 4, month, (x, y) => Math.abs(x.y1 - y.y1) >= 8).map(([a, b]): Card => {
        const [m, n] = [a, b].map((x) => MATERIALS.find((k) => k.id === x.id)?.name ?? x.id);
        return { id: `material:${a.id}-${b.id}:${month}`, to: "materials", ask: "Which one's price did better over a year, in rupees?", play: { kind: "pick", options: [m, n], right: a.y1 > b.y1 ? 0 : 1, bars: worths({ v: 100 + a.y1, small: `₹100 of ${m.toLowerCase().replace("us d", "US d")}`, ink: "d1" }, { v: 100 + b.y1, small: `₹100 of ${n.toLowerCase().replace("us d", "US d")}`, ink: "d2" }) }, says: "These prices end up in the costs of many companies.", href: "/materials", open: "See who it affects" };
      });
    }),
    attempt(async () => biggestMoves(await getInvestors(), 8).bought.filter((m) => m.stake.pct >= 1 && m.stake.pct <= 60).map((m): Card => ({
      id: `owner:${m.investor.slug}:${m.stake.symbol}`, to: "investors", s: [m.stake.symbol], sec: m.stake.sector, ask: `${m.investor.name} bought more of ${m.stake.name}`,
      play: { kind: "read", face: m.stake.symbol, bars: [{ n: Math.max(1, Math.round(m.stake.pct)), big: `${m.stake.pct.toFixed(1)}%`, small: "Theirs now", ink: "mark" }, { n: 100 - Math.max(1, Math.round(m.stake.pct)), big: `${(100 - m.stake.pct).toFixed(1)}%`, small: "Everyone else's", ink: "soft" }] },
      says: `Up by ${m.change.toFixed(2)} points in a quarter. Each dot is one percent of the company.`, href: `/investors/${m.investor.slug}`, open: "See all they own",
    }))),
    attempt(async () => {
      const w = await getWorld();
      return w && w.rows.length >= 8 ? [{ id: `world:${today}`, to: "world", ask: `Of ${w.rows.length} markets around the world, how many rose in their last session?`, play: { kind: "share", of: w.rows.length, truth: w.rows.filter((r) => r.d > 0).length, yes: "Rose", no: "Fell" }, says: "From New York to Tokyo, each in its own last session.", href: "/world", open: "See them on India's clock" }] : [];
    }),
    attempt(async () => {
      const v = await getVolumeView(), last = [...v.days].reverse().find((d) => v.events[d]?.length);
      return last ? v.events[last].filter((e) => SYMBOL_META_BY_SYMBOL[e.s]).slice(0, 5).map((e): Card => ({ id: `volume:${e.s}:${last}`, to: "volume", s: [e.s], sec: SYMBOL_META_BY_SYMBOL[e.s]?.sector, ask: `${nameOf(e.s)} was far busier than usual`, play: { kind: "read", face: e.s, bars: [{ n: Math.max(1, Math.round(80 / Math.max(e.times, 1))), big: "Usual", small: "A normal day", ink: "soft" }, { n: 80, big: `${e.times.toFixed(1)} times`, small: `On ${day(last)}`, ink: "d1" }] }, says: `${e.times.toFixed(1)} times its usual trading, on ${day(last)}. Heavy trading is a reason to look, not an answer.`, href: stock(e.s, "#price"), open: "See what happened" })) : [];
    }),
    attempt(async () => {
      const p = await getPair(today);
      return p ? [{ id: `dots:${today}`, to: "dots", s: [p.from.s, p.to.s], ask: `Can you connect ${p.from.n} to ${p.to.n}?`, play: { kind: "read", face: p.from.s }, says: `Through shared owners, groups and trades. It can be done in ${p.best} links.`, href: "/dots", open: "Try it" }] : [];
    }),
    attempt(async () => {
      const first = (await getRiddle(today))?.clues[0];
      return first ? [{ id: `play:${today}`, to: "play", ask: "Which company is this?", play: { kind: "read" }, says: `First clue: ${first.says.replace(/\.$/, "")}.`, href: "/play", open: "Make a guess" }] : [];
    }),
  ]);
  return [...sums(), ...lists.flat()];
}
