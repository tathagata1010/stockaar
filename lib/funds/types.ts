// What we hold about every mutual fund scheme. All of it comes from AMFI, the fund industry's
// own body: daily prices, the performance report and what each scheme charges.

/** Percent a year over 1, 3, 5 and 10 years. Over one year it is simply the change. */
export type Years = [one: number | null, three: number | null, five: number | null, ten: number | null];

export type Fund = {
  /** Its address: /funds/<id>. Kept for good once given, even if the scheme is renamed. */
  id: string;
  n: string;
  /** The fund house, as AMFI writes it, without "Mutual Fund". */
  h: string;
  k: KindId;
  /** AMFI's codes of the direct and the regular plan that pay nothing out (growth). An ETF has one. */
  d?: string; r?: string;
  /** Price of one unit in each, and the day it is for. */
  p?: number; pr?: number; day: string;
  /** What it measures itself against, as filed. */
  b: string;
  /** 0 low, 5 very high, on SEBI's scale. */
  risk: number;
  /** Money in it, in crore. */
  size: number | null;
  yd: Years; yr: Years; yb: Years;
  /** What it charges a year, in percent. */
  cd?: number; cr?: number;
  /** First month-end price we have. */
  from?: string;
};

export type FundFile = { builtAt: number; /** The day the prices and returns are for. */ day: string; costsOn: string; funds: Fund[] };

/** Month-ends since January 2013, then one price a week for the last year, for every fund on the same days. */
export type PriceFile = { days: string[]; /** Where a fund's prices begin in `days`, then one for each day. 0 is a day without one. */ rows: Record<string, [start: number, ...prices: number[]]> };

export type GroupId = "shares" | "index" | "mixed" | "bonds" | "metals" | "others";
export type KindId =
  | "large-cap" | "large-mid-cap" | "flexi-cap" | "multi-cap" | "mid-cap" | "small-cap" | "value" | "contra" | "dividend-yield" | "focused" | "elss" | "sector"
  | "index-shares" | "etf-shares" | "index-bonds" | "etf-bonds"
  | "aggressive-hybrid" | "balanced-hybrid" | "conservative-hybrid" | "balanced-advantage" | "multi-asset" | "equity-savings" | "arbitrage" | "retirement" | "children"
  | "overnight" | "liquid" | "ultra-short" | "low-duration" | "money-market" | "short-term" | "medium-term" | "medium-long-term" | "long-term" | "dynamic-bond" | "corporate-bond" | "credit-risk" | "banking-psu" | "gilt" | "floater" | "fixed-term"
  | "gold" | "silver" | "overseas" | "fund-of-funds" | "life-cycle";
