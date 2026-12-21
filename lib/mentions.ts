// Which companies a headline or post is really about.
import { NSE_SYMBOLS } from "./nse-symbols";

// Tokens that look like symbols but aren't (avoid noise). NSE has "IT", "TCS" etc — short ones must be word-boundaried.
const STOPWORDS = new Set([
  "I", "A", "IS", "OR", "AT", "ON", "IN", "TO", "OF", "BY", "BE", "DO", "GO", "HE", "ME", "MY", "WE", "AS", "AN", "IF",
  "IT", "US", "SO", "UP", "NO", "OK", "PE", "EPS", "ROE", "ROCE", "CEO", "CFO", "USA", "USD", "INR", "NSE", "BSE",
  "IPO", "ETF", "API", "OTC", "FII", "DII", "NPS", "EMI", "TDS", "GST", "AMC", "NAV", "EOD", "WTI", "LTP", "MC",
  "ALL", "NEW", "OLD", "ONE", "TWO", "RBI", "SEBI", "GDP", "Q1", "Q2", "Q3", "Q4", "FY", "AI", "ML",
]);

// What headlines call a company when it is neither its ticker nor its listed name.
const ALIASES: Record<string, string[]> = {
  RELIANCE: ["RIL"], SBIN: ["SBI"], LT: ["L&T"], HINDUNILVR: ["HUL"], BHARTIARTL: ["Airtel"], MARUTI: ["Maruti"], ETERNAL: ["Zomato"],
  PAYTM: ["Paytm"], NYKAA: ["Nykaa"], TMPV: ["Tata Motors"], BAJFINANCE: ["Bajaj Finance"], HDFCBANK: ["HDFC Bank"], KOTAKBANK: ["Kotak Bank"],
};

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (t: string, flags: string) => new RegExp(`(?<![\\w&])${escape(t)}(?![\\w&])`, flags);

// One word of a name is never enough: "India" is not India Cements and "Power" is not Power Finance.
const MATCHERS = NSE_SYMBOLS.map((e) => {
  const words = e.name.replace(/\(.*?\)/g, "").trim().split(/\s+/);
  const symbol = e.symbol.toUpperCase();
  const tests: RegExp[] = [];
  if (symbol.length >= 3 && !STOPWORDS.has(symbol)) tests.push(word(symbol, ""));
  if (words.length >= 2) tests.push(word(words.slice(0, 2).join(" "), "i"));
  else if (words[0].length >= 5) tests.push(word(words[0], ""));
  for (const alias of ALIASES[e.symbol] ?? []) tests.push(word(alias, ""));
  return { symbol: e.symbol, tests };
});

export function extractSymbols(text: string): Set<string> {
  return new Set(MATCHERS.filter((m) => m.tests.some((t) => t.test(text))).map((m) => m.symbol));
}

const TESTS = new Map(MATCHERS.map((m) => [m.symbol, m.tests]));

export const mentions = (symbol: string, text: string) => TESTS.get(symbol)?.some((t) => t.test(text)) ?? false;
