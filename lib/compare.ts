import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";

const SEP = "-vs-";

const known = (s: string) => Object.prototype.hasOwnProperty.call(SYMBOL_META_BY_SYMBOL, s);

/** Alphabetical order gives each pair exactly one indexable URL. */
export function compareSlug(a: string, b: string): string {
  return [a, b].sort().join(SEP);
}

export function parseCompareSlug(raw: string): [string, string] | null {
  let slug = raw;
  try {
    slug = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const parts = slug.toUpperCase().split(SEP.toUpperCase());
  if (parts.length !== 2 || parts[0] === parts[1]) return null;
  const [a, b] = parts;
  return known(a) && known(b) ? [a, b] : null;
}

export const compareHref = (a: string, b: string) => `/compare/${encodeURIComponent(compareSlug(a, b))}`;

const PAIRS: [string, string][] = [
  ["TCS", "INFY"], ["HDFCBANK", "ICICIBANK"], ["SBIN", "BANKBARODA"], ["MARUTI", "M&M"],
  ["HINDUNILVR", "ITC"], ["SUNPHARMA", "CIPLA"], ["WIPRO", "HCLTECH"], ["TATASTEEL", "JSWSTEEL"],
  ["BAJFINANCE", "BAJAJFINSV"], ["KOTAKBANK", "AXISBANK"], ["NTPC", "POWERGRID"], ["ONGC", "RELIANCE"],
  ["ULTRACEMCO", "AMBUJACEM"], ["HAL", "BEL"], ["IRFC", "RVNL"], ["TITAN", "KALYANKJIL"],
  ["ADANIENT", "ADANIPORTS"], ["COALINDIA", "VEDL"], ["BHARTIARTL", "IDEA"], ["NESTLEIND", "BRITANNIA"],
];

export const POPULAR_COMPARISONS = PAIRS.filter(([a, b]) => known(a) && known(b));
