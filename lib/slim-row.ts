import type { UniverseRow } from "./universe";

/**
 * Keeps only what list tables draw. Rows handed to a client component are
 * serialised into the page, and 750 full rows came to about 2 MB.
 */
export function slimRow(r: UniverseRow): UniverseRow {
  const { fundamentals: f, scorecard: s } = r;
  return {
    ...r,
    fundamentals: f && {
      symbol: f.symbol,
      exchange: f.exchange,
      updatedAt: f.updatedAt,
      marketCap: f.marketCap,
      trailingPE: f.trailingPE,
      priceToBook: f.priceToBook,
      dividendYield: f.dividendYield,
      returnOnEquity: f.returnOnEquity,
      profitMargin: f.profitMargin,
      revenueGrowth: f.revenueGrowth,
    },
    scorecard: s && {
      composite: s.composite,
      pillars: {
        valuation: { ...s.pillars.valuation, notes: [] },
        growth: { ...s.pillars.growth, notes: [] },
        quality: { ...s.pillars.quality, notes: [] },
        momentum: { ...s.pillars.momentum, notes: [] },
      },
    },
  };
}
