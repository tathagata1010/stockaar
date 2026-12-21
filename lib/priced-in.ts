// "What growth is this price betting on?" A reverse valuation: instead of guessing a
// fair price, it asks how fast profit must grow for today's price to pay off.

/** What a careful investor might want each year from a share, in percent. */
export const DEFAULT_WANT = 12;
/** Growth after ten years, roughly the pace of prices and the economy. */
export const LATER_GROWTH = 5;
const YEARS = 10;

/** How many rupees today's ₹1 of yearly profit is worth, if it grows at `growth`% for ten years. */
export function worthOfOneRupee(growth: number, want = DEFAULT_WANT): number {
  const g = 1 + growth / 100;
  const r = 1 + want / 100;
  let total = 0;
  for (let t = 1; t <= YEARS; t++) total += (g / r) ** t;
  const later = 1 + LATER_GROWTH / 100;
  return total + ((g / r) ** YEARS * later) / (r - later);
}

const LOW = -30;
const HIGH = 80;

/** Yearly profit growth for ten years that makes this P/E pay `want`% a year. Null without a profit. */
export function growthPricedIn(pe: number | null | undefined, want = DEFAULT_WANT): number | null {
  if (!pe || !Number.isFinite(pe) || pe <= 0 || want <= LATER_GROWTH) return null;
  if (worthOfOneRupee(LOW, want) >= pe) return LOW;
  if (worthOfOneRupee(HIGH, want) <= pe) return HIGH;
  let lo = LOW;
  let hi = HIGH;
  // The value only rises with growth, so halving the gap always lands on the answer.
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (worthOfOneRupee(mid, want) < pe) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
