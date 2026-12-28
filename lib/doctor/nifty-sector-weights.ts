// How much of the Nifty 50 sits in each of our sectors, in percent. For the line "yours is 40%
// banks, the Nifty 30%", not for trading. Built by scripts/build-weights.mts, twice a year.
import seed from "@/lib/nifty-weights-seed.json";

export const NIFTY_SECTOR_WEIGHTS: Record<string, number> = seed.sectors;

export function niftyWeightFor(sector: string): number {
  return NIFTY_SECTOR_WEIGHTS[sector] ?? 0;
}
