import { cache } from "react";
import { isLender } from "./company-metrics";
import { glanceOf } from "./glance";
import { getIndexFile, getStockDays } from "./market-days";
import { NSE_SYMBOLS } from "./nse-symbols";
import { getOwners } from "./owners";
import { getStatements } from "./statements";
import { seriesOf } from "./stock-days";
import { moneyScene, ownersScene, profitScene, verdictScene, yearScene, type Scene, type Story } from "./story";
import { getUniverse } from "./universe";
import { soon } from "./utils";
import { getShareholdingTimeline } from "./xbrl-shp";

/** A company's story, or null for one we do not cover or know too little about. */
export const getStory = cache(async (symbol: string): Promise<Story | null> => {
  const entry = NSE_SYMBOLS.find((s) => s.symbol === symbol);
  if (!entry) return null;
  const [days, index, statements, owners, universe, glance, timeline] = await Promise.all([
    getStockDays(), getIndexFile(), getStatements().catch(() => null), getOwners(), getUniverse(),
    soon(glanceOf(entry), 8_000), entry.exchange === "NSE" ? soon(getShareholdingTimeline(symbol), 6_000) : null,
  ]);
  const series = seriesOf(days, symbol), years = statements?.[symbol] ?? [], quote = universe.find((r) => r.entry.symbol === symbol)?.quote;
  const scenes = [
    yearScene(series, { days: index.days, closes: index.rows["nifty-50"]?.d ?? [] }),
    profitScene(years), moneyScene(years, isLender(entry.sector)), ownersScene(timeline?.quarters ?? [], owners[symbol]), verdictScene(glance?.answers ?? []),
  ].filter((s): s is Scene => !!s);
  if (scenes.length < 2) return null;
  return { symbol, name: entry.name, sector: entry.sector, price: quote?.lastPrice ?? null, move: quote?.changePct ?? null, asOf: series.findLast((d) => d.close !== null)?.day ?? "", scenes };
});
