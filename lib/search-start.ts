// What the search box shows before anything is typed: the past month of the main and sector
// indices, the stocks most money went through, and the names of our lists to search by.
import { CALCS, hrefOf } from "./calc";
import { KINDS } from "./funds/kinds";
import { change } from "./index-days";
import { indexHref } from "./index-links";
import { getIssues } from "./ipo-data";
import { ipoHref, pagesOf } from "./ipo-page";
import { getIndexFile, getStockDays, oncePer } from "./market-days";
import type { IndexFile } from "./index-days";
import type { IssueFile } from "./ipos";
import { NSE_SYMBOLS } from "./nse-symbols";
import { SCANS } from "./scans";
import type { StockDays } from "./stock-days";
import { seriesOf } from "./stock-days";
import { THEMES } from "./themes";

export type MiniMarket = { name: string; href: string; closes: number[]; move: number };
export type Place = { label: string; href: string; kind: "Index" | "Theme" | "Scan" | "Calculator" | "Funds" | "IPO"; words?: string };
export type SearchStart = { day: string | null; main: MiniMarket[]; sectors: MiniMarket[]; traded: { symbol: string; name: string; move: number | null }[]; places: Place[] };

const MONTH = 21;
const MAIN = ["nifty-50", "nifty-bank", "nifty-midcap-150", "nifty-smallcap-250"];

const marketsOf = oncePer((file: IndexFile) => {
  const mini = (slug: string): MiniMarket | null => {
    const row = file.rows[slug], move = row && change(row.d, MONTH);
    if (!row || move == null) return null;
    return { name: row.n, href: indexHref(slug), closes: row.d.slice(-MONTH - 1).filter((v): v is number => v !== null).map((v) => Math.round(v)), move };
  };
  const all = Object.keys(file.rows).filter((s) => file.rows[s].g === "Sectors").map(mini).filter((m) => m !== null).sort((a, b) => b.move - a.move);
  return {
    main: MAIN.map(mini).filter((m) => m !== null),
    // The two that rose most and the two that fell most, so the spread shows at a glance.
    sectors: all.length > 4 ? [...all.slice(0, 2), ...all.slice(-2)] : all,
    places: Object.entries(file.rows).map(([slug, r]): Place => ({ label: r.n, href: indexHref(slug), kind: "Index" })),
  };
});

const tradedOf = oncePer((file: StockDays) =>
  NSE_SYMBOLS.map((s) => {
    const [before, last] = seriesOf(file, s.symbol).slice(-2);
    return { symbol: s.symbol, name: s.name, traded: last?.traded ?? 0, move: before?.close && last?.close ? (last.close / before.close - 1) * 100 : null };
  }).sort((a, b) => b.traded - a.traded).slice(0, 10).map(({ symbol, name, move }) => ({ symbol, name, move })));

const LISTS: Place[] = [
  ...CALCS.map((c): Place => ({ label: c.name, href: hrefOf(c), kind: "Calculator", ...(c.also && { words: c.also }) })),
  ...KINDS.map((k): Place => ({ label: /fund|ETF|plan/i.test(k.name) ? k.name : `${k.name} funds`, href: `/funds/category/${k.id}`, kind: "Funds" })),
  ...THEMES.map((t): Place => ({ label: t.name, href: `/themes/${t.id}`, kind: "Theme", words: t.words })),
  ...SCANS.map((s): Place => ({ label: s.name, href: `/scans/${s.id}`, kind: "Scan" })),
];

/** Newly listed companies are not in our list of stocks yet, so this is where a search finds them. */
const iposOf = (file: IssueFile | null): Place[] => (file ? pagesOf(file).map((i) => ({ label: `${i.n} IPO`, href: ipoHref(i), kind: "IPO", words: i.s })) : []);

export async function searchStart(): Promise<SearchStart> {
  const [index, stocks, issues] = await Promise.all([getIndexFile(), getStockDays(), getIssues().catch(() => null)]);
  const { main, sectors, places } = marketsOf(index);
  return { day: stocks.days.at(-1) ?? null, main, sectors, traded: tradedOf(stocks), places: [...places, ...LISTS, ...iposOf(issues)] };
}
