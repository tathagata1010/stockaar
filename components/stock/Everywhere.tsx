// Where else in the app one company turns up today: the lists it is on, its closest rival, who
// owns it, what it buys. The same cards every page ends with, each holding a fact about this company.
import { NextSteps, type StepCard } from "@/components/NextSteps";
import { ScanArt } from "@/components/scans/ScanArt";
import { Sparkline } from "@/components/charts/Sparkline";
import { Faces } from "@/components/ui/Visuals";
import { compareHref } from "@/lib/compare";
import { QUADRANTS } from "@/lib/index-days";
import { indicesOf } from "@/lib/index-members";
import { getInvestors } from "@/lib/investors";
import { hubName, hubsOf, indexIn } from "@/lib/links";
import { getWeb } from "@/lib/links-data";
import { getIndexFile } from "@/lib/market-days";
import { rotationView } from "@/lib/market-view";
import { getMaterials, materialsFor } from "@/lib/materials";
import type { SymbolEntry } from "@/lib/nse-symbols";
import { getPeers } from "@/lib/peers";
import { getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";
import { themesOf } from "@/lib/themes";
import { themeStats } from "@/lib/theme-data";

const attempt = async <T,>(work: () => Promise<T>): Promise<T | null> => { try { return await work(); } catch { return null; } };
const pct = (v: number) => `${v >= 0 ? "up" : "down"} ${Math.abs(v).toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export async function Everywhere({ entry }: { entry: SymbolEntry }) {
  const { symbol, name, sector } = entry, s = encodeURIComponent(symbol);
  const [data, peers, investors, prices, index] = await Promise.all([
    attempt(getScanData), attempt(() => getPeers(symbol, sector, 3)), attempt(getInvestors), attempt(getMaterials), attempt(getIndexFile),
  ]);
  const cards: StepCard[] = [], row = data?.results.rows[symbol];

  const lists = (data?.results.bySymbol[symbol] ?? []).flatMap((id) => findScan(id) ?? []);
  if (lists.length) cards.push({ tool: "scans", title: `On ${lists.length} ${lists.length === 1 ? "list" : "lists"} today`, href: `/scans/match?symbol=${s}`, why: "See each rule, and what such stocks did next.", says: lists.slice(0, 2).map((l) => l.name).join(", ") + (lists.length > 2 ? ` and ${lists.length - 2} more` : ""), art: <ScanArt id={lists[0].id} group={lists[0].group} className="!h-9 !w-[66px]" /> });

  if (peers?.length) {
    const rival = peers[0].entry;
    cards.push({ tool: "compare", title: `Beside ${rival.name}`, href: compareHref(symbol, rival.symbol), why: "Growth, debt, returns and price, line by line.", says: peers.length > 1 ? `Then add ${peers.slice(1).map((p) => p.entry.name).join(" or ")}` : "Its largest rival", art: <Faces symbols={[symbol, rival.symbol]} className="shrink-0" /> });
  }

  const web = await attempt(getWeb), me = web ? indexIn(web, symbol) : -1, ties = web && me >= 0 ? hubsOf(web)[me] : [];
  if (web && ties.length > 1) cards.push({ tool: "dots", title: `Tied to others in ${ties.length} ways`, href: `/dots?s=${s}`, why: "See the web around it, and how it connects to any other company.", says: ties.slice(0, 2).map((h) => hubName(web.h[h])).join(" and "), art: <Faces symbols={[...new Set(ties.slice(0, 4).map((h) => web.s[web.h[h].m.find((c) => c !== me)!]))]} /> });

  const mine = (investors ?? []).flatMap((i) => { const at = i.stakes.find((x) => x.symbol === symbol && !x.promoter); return at && i.stakes.length > 1 ? [{ i, at }] : []; }).sort((a, b) => b.at.pct - a.at.pct)[0];
  if (mine) cards.push({ tool: "investors", title: mine.i.name, href: `/investors/${mine.i.slug}`, why: `Owns ${mine.at.pct.toFixed(1)}% of it. See what else it holds.`, says: `${mine.i.stakes.length - 1} other companies`, art: <Faces symbols={mine.i.stakes.filter((x) => x.symbol !== symbol).slice(0, 4).map((x) => x.symbol)} className="shrink-0" /> });

  if (row?.r1y != null) cards.push({ tool: "returns", title: "If you had bought a year ago", href: `/tools/returns?s=${s}`, why: "Try any amount and date, or a monthly SIP, beside the Nifty.", says: `₹10,000 would be ₹${Math.round(10_000 * (1 + row.r1y / 100)).toLocaleString("en-IN")} now`, art: <Sparkline points={row.sp} width={72} height={30} /> });

  const theme = themesOf(symbol)[0], t = theme && data ? themeStats(theme, data.results) : null;
  if (theme) cards.push({ tool: "themes", title: `${theme.name}${theme.kind === "group" ? " group" : ""}`, href: `/themes/${theme.id}`, why: "The other companies that move on the same story.", says: t?.r1m != null ? `${cap(pct(t.r1m))} over a month, on average` : `${theme.symbols.length} companies`, art: <Faces symbols={theme.symbols.filter((x) => x !== symbol).slice(0, 4)} className="shrink-0" /> });

  const material = prices ? materialsFor(symbol, prices)[0] : undefined;
  if (material) cards.push({ tool: "materials", title: `${material.material.name} ${material.pays ? "is a cost" : "is income"} for it`, href: "/materials", why: material.why, says: `${cap(pct(material.price.y1))} in a year, ${pct(material.price.m3)} in three months`, art: <Sparkline points={material.price.spark} width={72} height={30} /> });

  if (index && cards.length < 6) {
    const spots = rotationView(index).spots.Sectors, home = indicesOf(symbol, index).map((h) => spots.find((x) => x.slug === h.slug)).find(Boolean), corner = home && QUADRANTS.find((q) => q.id === home.at);
    if (home && corner) cards.push({ tool: "rotation", title: `${home.name} is ${corner.name.toLowerCase()}`, href: "/rotation", why: "See its sector beside the others on one map.", says: corner.means });
  }
  return <NextSteps page="stock" title={`Where else ${name.length > 22 ? symbol : name} turns up`} company={{ symbol, name }} cards={cards.length >= 3 ? cards.slice(0, 6) : undefined} />;
}
