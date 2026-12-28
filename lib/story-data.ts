import { cache } from "react";
import { isLender } from "./company-metrics";
import { getConcalls } from "./concalls";
import { getFiled } from "./filed-results";
import { glanceOf } from "./glance";
import { hubsOf, indexIn, type Web } from "./links";
import { getWeb } from "./links-data";
import { getIndexFile, getStockDays } from "./market-days";
import { effectWords, getMaterials, materialsFor } from "./materials";
import { NSE_SYMBOLS, type SymbolEntry } from "./nse-symbols";
import { getOwners, ownerKey, type Owners } from "./owners";
import { peerGroup } from "./peer-group";
import { getScanData } from "./scan-data";
import { getStatements, type Statements } from "./statements";
import { seriesOf } from "./stock-days";
import { moneyScene, ownersScene, profitScene, yearScene, type Scene, type Story } from "./story";
import { tell, type Facts, type Place } from "./story-pick";
import { twelveOf } from "./twelve";
import { getUniverse, type UniverseRow } from "./universe";
import { soon } from "./utils";
import { workName, workOf } from "./work-names";
import { getShareholdingTimeline } from "./xbrl-shp";

const entryOf = (symbol: string) => NSE_SYMBOLS.find((s) => s.symbol === symbol);
const shareholdingOf = (symbol: string, nse: boolean) => (nse ? soon(getShareholdingTimeline(symbol), 6_000) : Promise.resolve(null));

/** The groups, themes and line of work it belongs to, and its place in each by market value. */
export function placesOf(web: Web, symbol: string): Place[] {
  const me = indexIn(web, symbol);
  if (me < 0) return [];
  return web.h.flatMap((h): Place[] => (h.k !== "owner" && h.m.includes(me) ? [{ at: h.m.indexOf(me) + 1, of: h.m.length, kind: h.k, name: h.n, about: h.k === "theme" ? h.about : undefined }] : []));
}
/** An outside investor people know, with a page here. */
function holderOf(web: Web, symbol: string, filed: Owners | undefined): Facts["holder"] {
  const me = indexIn(web, symbol);
  if (me < 0) return null;
  const all = hubsOf(web)[me].map((i) => web.h[i]).filter((h) => h.k === "owner" && !h.quiet && h.self === undefined).map((h) => ({ name: h.n, pct: h.p![h.m.indexOf(me)] }));
  // Only a person, and only one who is not among its promoters.
  const person = (name: string) => filed?.holders.some((h) => ownerKey(h.name) === ownerKey(name) && h.kind === "person");
  return all.sort((a, b) => b.pct - a.pct).find((h) => person(h.name)) ?? null;
}
const middle = (list: number[]) => { const s = [...list].sort((a, b) => a - b); return s.length >= 4 ? (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2 : null; };
function typicalOf(symbol: string, universe: UniverseRow[], statements: Statements | null): Facts["typical"] {
  const group = peerGroup(symbol, 5);
  if (!group || group.level === "sector") return null;
  const others = new Set(group.members.filter((s) => s !== symbol));
  const pe = universe.filter((r) => others.has(r.entry.symbol)).map((r) => r.fundamentals?.trailingPE).filter((p): p is number => typeof p === "number" && p > 0 && p < 500);
  const keeps = [...others].flatMap((s) => { const y = statements?.[s]?.findLast((r) => typeof r.profit === "number" && typeof r.sales === "number" && r.sales > 0); return y ? [(y.profit! / y.sales!) * 100] : []; });
  return { name: workName(group.name), pe: middle(pe), keeps: middle(keeps) };
}

/** Everything a story is chosen from. `quick` leaves out what has to be asked of another site. */
export async function factsOf(symbol: string, quick = false): Promise<{ facts: Facts; row: UniverseRow | undefined; entry: SymbolEntry } | null> {
  const entry = entryOf(symbol);
  if (!entry) return null;
  const [days, index, statements, owners, universe, glance, timeline, filed, calls, web, prices] = await Promise.all([
    getStockDays(), getIndexFile(), getStatements().catch(() => null), getOwners(), getUniverse(),
    quick ? null : soon(glanceOf(entry), 8_000), shareholdingOf(symbol, !quick && entry.exchange === "NSE"), getFiled(), getConcalls().catch(() => ({}) as Awaited<ReturnType<typeof getConcalls>>), getWeb().catch(() => null), soon(getMaterials().catch(() => []), 2_500),
  ]);
  // Today's twelve are each shown for a reason, and the story starts with it.
  const scan = quick ? null : await getScanData().catch(() => null), lead = scan ? twelveOf(scan).find((b) => b.symbol === symbol)?.lead : undefined;
  // The daily file gains a session overnight. Until then the latest one is known from the scans.
  const day = scan && new Date(scan.snap.asOf + 19_800_000).toISOString().slice(0, 10), now = scan?.results.rows[symbol], tip = scan?.snap.history.at(-1);
  const nifty = { days: index.days, closes: index.rows["nifty-50"]?.d ?? [] }, ahead = day && tip && day > nifty.days.at(-1)! && new Date(tip.t + 19_800_000).toISOString().slice(0, 10) === day;
  const series = seriesOf(days, symbol), row = universe.find((r) => r.entry.symbol === symbol), link = materialsFor(symbol, prices ?? [])[0], paid = row?.fundamentals?.dividendYield;
  const facts: Facts = {
    name: entry.name, lender: isLender(entry.sector), series, latest: day && typeof now?.d === "number" && now.p ? { day, move: now.d, close: now.p } : null, nifty: ahead ? { days: [...nifty.days, day], closes: [...nifty.closes, tip.nifty] } : nifty, years: statements?.[symbol] ?? [], filed: filed[symbol],
    shareholding: timeline?.quarters ?? [], owners: owners[symbol], promoterNet: row?.promoters?.net, holder: web && holderOf(web, symbol, owners[symbol]), call: calls[symbol], places: web ? placesOf(web, symbol) : [],
    pe: row?.fundamentals?.trailingPE, typical: typicalOf(symbol, universe, statements), dividend: typeof paid === "number" ? paid * 100 : null,
    material: link ? { name: link.material.name, move: link.price.m3, why: `${link.who}: ${link.why.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`, effect: effectWords(link.pays, link.price.m3) } : null,
    lead, answers: glance?.answers ?? [],
  };
  return { facts, row, entry };
}

/** A company's story, or null for one we do not cover or know too little about. */
export const getStory = cache(async (symbol: string): Promise<Story | null> => {
  const known = await factsOf(symbol);
  if (!known) return null;
  const { facts, row, entry } = known, scenes = tell(facts);
  if (scenes.length < 2) return null;
  return { symbol, name: entry.name, work: workOf(symbol), price: row?.quote?.lastPrice ?? null, move: row?.quote?.changePct ?? null, asOf: facts.series.findLast((d) => d.close !== null)?.day ?? "", scenes };
});

/** The four plain pictures the daily riddle asks with. They are the same for every company and never name it. */
export async function getClues(symbol: string): Promise<Scene[]> {
  const entry = entryOf(symbol);
  if (!entry) return [];
  const [days, index, statements, owners, timeline] = await Promise.all([getStockDays(), getIndexFile(), getStatements().catch(() => null), getOwners(), shareholdingOf(symbol, entry.exchange === "NSE")]);
  const years = statements?.[symbol] ?? [];
  return [yearScene(seriesOf(days, symbol), { days: index.days, closes: index.rows["nifty-50"]?.d ?? [] }), profitScene(years), moneyScene(years, isLender(entry.sector)), ownersScene(timeline?.quarters ?? [], owners[symbol])].filter((s): s is Scene => !!s);
}
