// The highest and lowest price of the past year. A company that split off a business
// (Vedanta in April 2026) trades far lower overnight, and a yearly high from before that
// day belongs to a larger company, so its range starts on the first day after.
import { cache } from "react";
import { getStockDays } from "./market-days";
import { sincePartingOf, seriesOf } from "./stock-days";

export type YearRange = { low: number; high: number; /** Set when the range starts after a demerger. */ since: string | null };
type Prices = { yearLow?: number; yearHigh?: number } | null | undefined;

const parted = cache(async (symbol: string) => sincePartingOf(seriesOf(await getStockDays(), symbol)));

/** The day this company split off a business in the past year, if it did. Figures from before it are not comparable. */
export const demergedOn = async (symbol: string): Promise<string | null> => (await parted(symbol).catch(() => null))?.day ?? null;

export async function yearRange(symbol: string, quote: (Prices & { lastPrice?: number; change?: number; dayHigh?: number; dayLow?: number }) | null, fundamentals?: Prices): Promise<YearRange | null> {
  const after = await parted(symbol).catch(() => null);
  if (after) {
    const seen = [...after.closes.map((d) => d.close), ...(quote?.lastPrice ? [quote.lastPrice] : [])];
    return { low: Math.min(...seen), high: Math.max(...seen), since: after.day };
  }
  const low = quote?.yearLow ?? fundamentals?.yearLow, high = quote?.yearHigh ?? fundamentals?.yearHigh;
  if (!low || !high || high <= low) return null;
  // For a few days after a split Yahoo's yearly high can miss the latest sessions (Bosch, 23 December 2026).
  const now = [quote?.lastPrice, quote?.dayHigh, quote?.dayLow, quote?.lastPrice && quote.change !== undefined ? quote.lastPrice - quote.change : undefined].filter((v): v is number => !!v && v > 0);
  return { low: Math.min(low, ...now), high: Math.max(high, ...now), since: null };
}
