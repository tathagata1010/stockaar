import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";

const SEP = "-vs-";

const known = (s: string) => Object.prototype.hasOwnProperty.call(SYMBOL_META_BY_SYMBOL, s);

/** Most companies one table can hold and still be read. */
export const MAX_COMPARE = 8;

/** Alphabetical order gives each set of companies exactly one URL. */
export function compareSlug(...symbols: string[]): string {
  return [...symbols].sort().join(SEP);
}

/** Two to eight different companies we cover, or null. */
export function parseCompareSlug(raw: string): string[] | null {
  let slug = raw;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const parts = slug.toUpperCase().split(SEP.toUpperCase());
  if (parts.length < 2 || parts.length > MAX_COMPARE || new Set(parts).size !== parts.length) return null;
  return parts.every(known) ? parts : null;
}

export const compareHref = (...symbols: string[]) => `/compare/${encodeURIComponent(compareSlug(...symbols))}`;

const PAIRS: [string, string][] = [
  ["TCS", "INFY"], ["HDFCBANK", "ICICIBANK"], ["SBIN", "BANKBARODA"], ["MARUTI", "M&M"],
  ["HINDUNILVR", "ITC"], ["SUNPHARMA", "CIPLA"], ["WIPRO", "HCLTECH"], ["TATASTEEL", "JSWSTEEL"],
  ["BAJFINANCE", "BAJAJFINSV"], ["KOTAKBANK", "AXISBANK"], ["NTPC", "POWERGRID"], ["ONGC", "RELIANCE"],
  ["ULTRACEMCO", "AMBUJACEM"], ["HAL", "BEL"], ["IRFC", "RVNL"], ["TITAN", "KALYANKJIL"],
  ["ADANIENT", "ADANIPORTS"], ["COALINDIA", "VEDL"], ["BHARTIARTL", "IDEA"], ["NESTLEIND", "BRITANNIA"],
];

export const POPULAR_COMPARISONS = PAIRS.filter(([a, b]) => known(a) && known(b));
