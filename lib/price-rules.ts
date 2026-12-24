// Scan rules that need nothing but prices and volumes. They live apart from the
// other scans because they are also replayed on past data to build track records.
import type { Technical } from "./technical-universe";

export type PriceInput = {
  t: Technical;
  nifty: { r3m: number | null; r6m: number | null } | null;
  /** Change in the latest session, in percent. */
  day: number | null;
};

const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
export const inUptrend = (t: Technical | null) => !!t && num(t.sma50) > num(t.sma200) && t.close > num(t.sma200);

export const PRICE_RULES: Record<string, (c: PriceInput) => boolean> = {
  "fresh-52-week-highs": ({ t }) => t.sessionsSinceHigh <= 5 && t.gapFromHigh <= 3,
  "six-month-breakouts": ({ t }) => t.breakout,
  "steady-uptrend": ({ t }) => inUptrend(t) && t.close > num(t.sma50) && num(t.r3m) > 0,
  "pullback-in-uptrend": ({ t }) => inUptrend(t) && t.gapFromHigh >= 8 && t.gapFromHigh <= 20,
  "new-golden-cross": ({ t }) => num(t.crossAge) > 0 && num(t.crossAge) <= 15,
  recovering: ({ t }) => num(t.r6m) < -15 && num(t.r1m) > 5,
  "quiet-range": ({ t }) => num(t.range30) < 8,
  "beating-nifty": ({ t, nifty }) => num(t.r3m) - num(nifty?.r3m) > 15 && num(t.r6m) > num(nifty?.r6m),
  oversold: ({ t }) => num(t.rsi) < 30,
  overbought: ({ t }) => num(t.rsi) > 70,
  "volume-surge": ({ t }) => num(t.volRatio) >= 3,
  "rising-interest": ({ t }) => num(t.volTrend) >= 1.5 && num(t.r1m) > 0,
  "strong-day": ({ t, day }) => num(day) >= 4 && num(day) <= 25 && num(t.volRatio) >= 1.5,
  "bullish-engulfing": ({ t }) => t.candles.includes("bullish-engulfing"),
  hammer: ({ t }) => t.candles.includes("hammer"),
  "morning-star": ({ t }) => t.candles.includes("morning-star"),
  "bearish-engulfing": ({ t }) => t.candles.includes("bearish-engulfing"),
  "shooting-star": ({ t }) => t.candles.includes("shooting-star"),
  "narrowest-day": ({ t }) => t.candles.includes("narrowest-day"),
  "in-a-downtrend": ({ t }) => t.close < num(t.sma200) && num(t.r3m) < -20,
};
