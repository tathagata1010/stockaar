import { isTradingDay, MARKET_OPEN_MIN, startOfIstDay } from "@/lib/constants";

// When the alert job may write to somebody. It can ring a phone, so nothing goes out at night: what is
// filed then waits for the morning. The runs themselves are in vercel.json, in UTC, and the words about
// them on /alerts. scripts/check-alerts.mts holds the three together.

const MORNING = 8 * 60 + 30, NIGHT = 21 * 60 + 30;
const minuteInIndia = (now: number) => (now - startOfIstDay(now)) / 60_000;

export const isNight = (now = Date.now()): boolean => minuteInIndia(now) < MORNING || minuteInIndia(now) >= NIGHT;

/** Whether a price's change is today's. At a weekend or before the market opens it is the last trading day's. */
export const changeIsToday = (now = Date.now()): boolean => isTradingDay(now) && minuteInIndia(now) >= MARKET_OPEN_MIN;
