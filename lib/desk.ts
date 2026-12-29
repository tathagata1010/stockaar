// Today's reading from each tool, in a few rows. The desk on the home page shows the ones
// this visitor uses most. It is the same file for everyone: which of it to show is decided
// in the browser, so nobody's habits reach us and the CDN can answer nearly every request.
import { getFundBook } from "./funds/data";
import { ahead, groupList } from "./funds/view";
import { bandOf, returnsOf, type IndexFile } from "./index-days";
import { indexHref } from "./index-links";
import { biggestMoves, getInvestors } from "./investors";
import type { FeatureId } from "./journeys";
import { compareHref, POPULAR_COMPARISONS } from "./compare";
import { changesOf, getConcalls } from "./concalls";
import { getIndexFile, getStockDays } from "./market-days";
import { moodView, rotationView } from "./market-view";
import { getMaterials, MATERIALS } from "./materials";
import { basketOf, basketSays, worthOf } from "./basket";
import { getFutures } from "./futures-days";
import { betsSay, betsView, spansOf, strongest } from "./futures-view";
import { getWorld } from "./world";
import { getPair } from "./links-data";
import { getRiddle } from "./riddle-data";
import { indianDay } from "./riddle";
import { SYMBOL_META_BY_SYMBOL } from "./nse-symbols";
import { getScanData, type ScanData } from "./scan-data";
import { findScan } from "./scans";
import { getSectorPerformance } from "./sectors";
import { PRESETS, writeShape } from "./shapes";
import { seriesOf } from "./stock-days";
import { themeStats } from "./theme-data";
import { THEMES } from "./themes";
import { twelveOf } from "./twelve";
import { getVolumeView } from "./volume-store";

export type DeskRow = {
  label: string; href: string;
  /** A company's logo sits beside the row. */
  symbol?: string;
  note?: string;
  /** A percent change, coloured by direction. */
  move?: number;
  value?: string;
  line?: number[];
  /** What changed since this person last looked: "New" or a difference. Added in the browser. */
  since?: string;
  /** Symbols of the largest companies in it, shown as logos. */
  faces?: string[];
};
export type DeskCard = { says: string; rows: DeskRow[] };
export type Desk = Partial<Record<FeatureId, DeskCard>>;

const stock = (symbol: string, hash = "") => `/stock/${encodeURIComponent(symbol)}${hash}`;
const named = (symbol: string) => SYMBOL_META_BY_SYMBOL[symbol]?.name ?? symbol;
const short = (n: string) => n.replace(/^Nifty (India )?/, "");
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/** One tool without its data leaves its own card out, not the whole desk. */
const attempt = async <T,>(work: () => Promise<T | null>): Promise<T | null> => { try { return await work(); } catch { return null; } };

/** Not the six the dashboard already shows further down. */
const SCANS_SHOWN = ["strength-leaders", "best-quarter", "bought-to-keep", "targets-raised", "promoters-buying"];
const STARTS: { label: string; note: string; query: string }[] = [
  { label: "Strong and growing", note: "Price strength with sales and profit up 15%", query: "strengthMin=75&revGrowMin=15&earnGrowMin=15" },
  { label: "Low price, good returns", note: "P/E under 20, earns 15% on its money", query: "peMax=20&roeMin=15&deMax=80" },
  { label: "Good companies, fallen", note: "30% or more below their high", query: "roeMin=15&deMax=60&offHighMin=30" },
  { label: "Institutions buying", note: "Large investors bought in the past quarter", query: "instNetMin=25" },
];

function fromScans(data: ScanData): Desk {
  const { results } = data, rows = Object.values(results.rows);
  const up = rows.filter((r) => (r.d ?? 0) > 0).length, moved = rows.filter((r) => r.d).length;
  const tech = Object.values(data.snap.rows);
  const share = (list: typeof tech, test: (t: (typeof tech)[number]) => boolean) => (list.length ? `${Math.round((list.filter(test).length / list.length) * 100)}%` : "–");
  const reported = rows.filter((r) => r.q && r.ey !== null && r.mc).sort((a, b) => b.q!.localeCompare(a.q!) || b.mc! - a.mc!);
  const season = reported.filter((r) => r.q === reported[0]?.q), grew = season.filter((r) => r.ey! > 0).length;
  const themes = THEMES.map((t) => themeStats(t, results)).filter((t) => t.r1m !== null).sort((a, b) => b.r1m! - a.r1m!);
  return {
    watch: { says: "Twelve companies from today, under a minute each.", rows: twelveOf(data).slice(0, 5).map((b) => ({ symbol: b.symbol, label: b.name, note: b.why, href: `/watch?s=${encodeURIComponent(b.symbol)}` })) },
    scans: { says: `${many(results.counts["fresh-52-week-highs"] ?? 0, "stock")} set a new 52-week high.`, rows: SCANS_SHOWN.map((id) => ({ label: findScan(id)!.name, href: `/scans/${id}`, value: many(results.counts[id] ?? 0, "stock"), faces: [...(results.byScan[id] ?? [])].sort((a, b) => (results.rows[b]?.mc ?? 0) - (results.rows[a]?.mc ?? 0)).slice(0, 4) })) },
    screener: { says: `Start from a ready-made filter and change any part of it.`, rows: STARTS.map((s) => ({ label: s.label, note: s.note, href: `/screener?${s.query}` })) },
    results: { says: season.length ? `Profit grew at ${grew} of the ${season.length} companies that have reported the latest quarter.` : "Who grew and who shrank.", rows: season.slice(0, 5).map((r) => ({ symbol: r.s, label: r.n, note: "Profit against a year ago", href: stock(r.s, "#financials"), move: r.ey! })) },
    market: { says: `${up} of ${moved} stocks rose in the latest session.`, rows: [
      { label: "Above their 50-day average", href: "/market", value: share(tech.filter((t) => t.sma50 !== null), (t) => t.close > t.sma50!) },
      { label: "Above their 200-day average", href: "/market", value: share(tech.filter((t) => t.sma200 !== null), (t) => t.close > t.sma200!) },
      { label: "Up over three months", href: "/market", value: share(tech.filter((t) => t.r3m !== null), (t) => t.r3m! > 0) },
    ] },
    themes: { says: themes.length ? `${themes[0].theme.name} rose most over a month.` : "Companies that move on the same story.", rows: themes.slice(0, 4).map((t) => ({ label: t.theme.name, note: `${t.rows.length} companies, one month`, href: `/themes/${t.theme.id}`, move: t.r1m! })) },
  };
}

function fromIndices(file: IndexFile): Desk {
  const mood = moodView(file), spots = rotationView(file).spots.Sectors, lead = spots.filter((s) => s.at === "leading");
  const now = mood.now;
  return {
    ...(now && { mood: { says: `${now.score} out of 100: ${bandOf(now.score).name.toLowerCase()}${mood.monthAgo !== null && mood.monthAgo !== undefined ? `. A month ago it was ${mood.monthAgo}` : ""}.`, rows: now.parts.map((p) => ({ label: p.name, note: p.says, href: "/mood", value: String(p.score) })) } }),
    rotation: { says: lead.length ? `${lead.slice(0, 2).map((s) => short(s.name)).join(" and ")} ${lead.length > 1 ? "lead" : "leads"} the market.` : "No sector leads the market right now.", rows: (lead.length ? lead : spots).slice(0, 5).map((s) => ({ label: short(s.name), note: "One month", href: indexHref(s.slug), move: returnsOf(file, s.slug).m1 ?? undefined })) },
  };
}

export async function getDesk(): Promise<Desk> {
  const [scans, index, calls, volume, investors, materials, sectors, traded, bets, world, dots, play, funds, basket] = await Promise.all([
    attempt(async () => { const d = await getScanData(); return d && fromScans(d); }),
    attempt(async () => fromIndices(await getIndexFile())),
    attempt(async (): Promise<DeskCard> => {
      const all = Object.entries(await getConcalls()).filter(([s, c]) => SYMBOL_META_BY_SYMBOL[s] && c.headline.length).sort((a, b) => b[1].at.localeCompare(a[1].at));
      const raised = all.filter(([, c]) => changesOf(c).raised > 0).length;
      return { says: `${all.length} calls read. ${raised} raised a target.`, rows: all.slice(0, 4).map(([s, c]) => ({ symbol: s, label: named(s), note: c.headline[0].text, href: stock(s, "#outlook"), value: day(c.at) })) };
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const v = await getVolumeView(), last = [...v.days].reverse().find((d) => v.events[d]?.length);
      return last ? { says: `${many(v.events[last].length, "stock")} traded three times the usual or more on ${day(last)}.`, rows: v.events[last].slice(0, 5).map((e) => ({ symbol: e.s, label: named(e.s), note: `${e.times.toFixed(1)} times the usual`, href: stock(e.s, "#price"), move: e.move })) } : null;
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const { bought } = biggestMoves(await getInvestors(), 5);
      return bought.length ? { says: "The largest stakes raised last quarter.", rows: bought.map((m) => ({ symbol: m.stake.symbol, label: m.investor.name, note: `in ${m.stake.name}`, href: `/investors/${m.investor.slug}`, value: `+${m.change.toFixed(2)} points` })) } : null;
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const p = [...await getMaterials()].sort((a, b) => Math.abs(b.m1) - Math.abs(a.m1));
      return p.length ? { says: "The prices that moved most in a month.", rows: p.slice(0, 5).map((m) => ({ label: MATERIALS.find((x) => x.id === m.id)?.name ?? m.id, note: "One month, in rupees", href: "/materials", move: m.m1, line: m.spark })) } : null;
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const s = [...await getSectorPerformance()].sort((a, b) => b.avgChangePct - a.avgChangePct);
      return s.length ? { says: `${s[0].sector} did best in the latest session.`, rows: [...s.slice(0, 3), ...s.slice(-2)].map((x) => ({ label: x.sector, note: `${x.count} companies`, href: "/map", move: x.avgChangePct })) } : null;
    }),
    attempt(async (): Promise<DeskCard> => {
      const file = await getStockDays();
      const rows = Object.keys(file.rows).filter((s) => SYMBOL_META_BY_SYMBOL[s]).map((s) => ({ s, d: seriesOf(file, s).slice(-2) })).sort((a, b) => (b.d[1]?.traded ?? 0) - (a.d[1]?.traded ?? 0)).slice(0, 5);
      return { says: "Six plain answers first, then every figure behind them.", rows: rows.map(({ s, d }) => ({ symbol: s, label: named(s), note: "Among the most traded", href: stock(s), move: d[0]?.close && d[1]?.close ? (d[1].close / d[0].close - 1) * 100 : undefined })) };
    }),
    attempt(async (): Promise<Pick<Desk, "flows" | "futures">> => {
      const file = await getFutures(), v = betsView(file, await getIndexFile()), up = (w: "fii" | "client" | "pro" | "dii") => Math.round(v.tug.rise[w].at(-1)!);
      const week = spansOf(file).find((x) => x.id === "week"), fresh = week ? strongest(week.rows, "buyers-in").slice(0, 5) : [], count = week?.rows.filter((r) => r.move === "buyers-in").length ?? 0;
      return {
        flows: { says: betsSay(v.now, v.others), rows: ([["Foreign funds", "fii"], ["Everyone else", "client"], ["Brokers' own money", "pro"], ["Indian funds", "dii"]] as const).map(([label, w]) => ({ label, note: "Index bets on a rise, of every 100", href: "/flows", value: String(up(w)) })) },
        futures: { says: `New buyers came into ${many(count, "stock")} this week.`, rows: fresh.map((r) => ({ symbol: r.s, label: named(r.s), note: "Price and open contracts both up in a week", href: stock(r.s, "#futures"), move: r.p })) },
      };
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const w = await getWorld();
      return w && { says: `${w.rows.filter((r) => r.d > 0).length} of ${w.rows.length} world markets rose in their last session.`, rows: ["newyork", "tokyo", "hongkong", "london", "frankfurt"].flatMap((id) => { const r = w.rows.find((x) => x.id === id); return r ? [{ label: r.place, note: r.name, href: "/world", move: r.d }] : []; }) };
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const p = await getPair(indianDay());
      return p && { says: `Can you connect ${p.from.n} to ${p.to.n}?`, rows: [{ label: "Today's pair", note: `Shared owners, groups and trades. The fewest is ${p.best} links`, faces: [p.from.s, p.to.s], href: "/dots" }, { label: "Look around from Titan", note: "Tata, jewellery, and who else owns it", symbol: "TITAN", href: "/dots?s=TITAN" }] };
    }),
    attempt(async (): Promise<DeskCard | null> => {
      const r = await getRiddle(indianDay()), first = r?.clues[0];
      return first ? { says: "A new one every day. Six clues, six tries.", rows: [{ label: "Today's company", note: `First clue: ${first.says}`, href: "/play" }] } : null;
    }),
    attempt(async (): Promise<DeskCard> => {
      const book = await getFundBook(), five = ahead(groupList(book, "shares"), 5);
      return { says: `${five.ahead} of ${five.of} share funds beat their index over five years.`, rows: (["large-cap", "flexi-cap", "mid-cap", "small-cap", "elss"] as const).flatMap((id) => { const k = book.kinds.find((x) => x.id === id); return k && k.mid[2] !== null ? [{ label: k.name, note: `${k.count} funds. The middle one, a year over five`, href: `/funds/category/${id}`, value: `${k.mid[2].toFixed(1)}%` }] : []; }) };
    }),
    attempt(async (): Promise<DeskCard> => {
      const s = ["RELIANCE", "TCS", "HDFCBANK", "ITC", "TITAN"], b = basketOf(await getStockDays(), await getIndexFile(), s);
      return { says: `₹1,00,000 split over ${s.length} household names a year ago is ₹${Math.round(worthOf(b).at(-1)!).toLocaleString("en-IN")} now. ${basketSays(b).split(". ")[0].replace(/\.$/, "")}.`, rows: b.rows.map((r) => ({ symbol: r.s, label: r.n, note: "One year", href: `/tools/basket?s=${s.join(",")}`, move: (r.v.at(-1)! - 1) * 100 })) };
    }),
  ]);
  return {
    ...scans, ...index, ...bets, ...(world && { world }), ...(dots && { dots }), ...(play && { play }), ...(basket && { basket }), ...(funds && { funds }),
    ...(calls && { concalls: calls }), ...(volume && { volume }), ...(investors && { investors }), ...(materials && { materials }), ...(sectors && { map: sectors }), ...(traded && { stock: traded }),
    compare: { says: "Two to eight companies, side by side.", rows: POPULAR_COMPARISONS.slice(0, 5).map(([a, b]) => ({ symbol: a, label: `${named(a)} and ${named(b)}`, href: compareHref(a, b) })) },
    shapes: { says: "Pick a shape or draw your own.", rows: PRESETS.slice(0, 5).map((p) => ({ label: p.name, href: `/shapes?d=${writeShape(p.line)}`, line: p.line })) },
    returns: { says: "What an investment would be worth now, beside the Nifty.", rows: [["TCS", "ITC"], ["RELIANCE", "HDFCBANK"], ["TITAN", "MARUTI"]].map((s) => ({ symbol: s[0], label: s.map(named).join(" or "), href: `/tools/returns?s=${s.join(",")}` })) },
    calculators: { says: "A picture for every answer. Nothing you type leaves your device.", rows: [["What a SIP grows to", "/tools/sip-calculator"], ["Loan EMI and its interest", "/calculators/emi"], ["Income tax, old or new", "/calculators/income-tax"], ["How much to retire on", "/calculators/retirement"], ["Rent or buy a home", "/calculators/rent-or-buy"]].map(([label, href]) => ({ label, href })) },
    doctor: { says: "Checks what you hold for heavy concentration and weak spots.", rows: [] },
    today: { says: "Eight quick cards. Most ask you to guess first.", rows: [] },
    you: { says: "What the companies you open have in common, and others like them.", rows: [{ label: "Pick blind", note: "Two companies, no names. Which would you read about?", href: "/you#blind" }] },
    watchlist: { says: "The companies you follow, with what changed since yesterday.", rows: [] },
    alerts: { says: "An email when a price you chose is reached.", rows: [] },
  };
}
