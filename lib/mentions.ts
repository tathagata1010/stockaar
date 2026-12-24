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
  SUNPHARMA: ["Sun Pharma"], PAYTM: ["Paytm"], NYKAA: ["Nykaa"], TMPV: ["Tata Motors"], BAJFINANCE: ["Bajaj Finance"], HDFCBANK: ["HDFC Bank"], KOTAKBANK: ["Kotak Bank"],
};

const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (t: string, flags: string) => new RegExp(`(?<![\\w&])${escape(t)}(?![\\w&])`, flags);

const LINKS = new Set(["of", "and", "&", "the", "for"]);
const NAMES = NSE_SYMBOLS.map((e) => e.name.replace(/\(.*?\)/g, "").trim());
/** Everyday phrases, so the whole name is needed: any country has a central bank. */
const PLAIN = new Set(["central bank", "indian bank", "state bank", "new india", "general insurance", "blue star", "life insurance", "power finance", "city union", "sun pharma"]);

/**
 * How much of a name a headline must hold. One word is never enough: "India" is not India
 * Cements and "Power" is not Power Finance. Joining words do not count, or "Bank of" would
 * turn Bank of America into Bank of Baroda. Where companies share a start, more is needed.
 */
function nameNeeded(name: string): string {
  const words = name.split(/\s+/);
  let n = 0;
  for (let real = 0; n < words.length && real < 2; n++) if (!LINKS.has(words[n].toLowerCase())) real++;
  const lead = () => words.slice(0, n).join(" ").toLowerCase();
  while (n < words.length && (PLAIN.has(lead()) || NAMES.filter((x) => `${x.toLowerCase()} `.startsWith(`${lead()} `)).length > 1)) n++;
  return words.slice(0, n).join(" ");
}

/** Words that hold a company's name or symbol but are about something else. */
const NOT: Record<string, RegExp> = {
  BANKINDIA: /\b(?:State|Union|Central|Reserve|United) Bank of India/gi,
  BEL: /\bBEL\s?20\b/g,
};

const MATCHERS = NSE_SYMBOLS.map((e, i) => {
  const symbol = e.symbol.toUpperCase(), name = NAMES[i];
  const tests: RegExp[] = [];
  if (symbol.length >= 3 && !STOPWORDS.has(symbol)) tests.push(word(symbol, ""));
  if (/\s/.test(name)) tests.push(word(nameNeeded(name), "i"));
  else if (name.length >= 5) tests.push(word(name, ""));
  for (const alias of ALIASES[e.symbol] ?? []) tests.push(word(alias, ""));
  return { symbol: e.symbol, tests };
});
const hits = (symbol: string, tests: RegExp[], text: string) => { const t = NOT[symbol] ? text.replace(NOT[symbol], " ") : text; return tests.some((x) => x.test(t)); };

export function extractSymbols(text: string): Set<string> {
  return new Set(MATCHERS.filter((m) => hits(m.symbol, m.tests, text)).map((m) => m.symbol));
}

const TESTS = new Map(MATCHERS.map((m) => [m.symbol, m.tests]));

export const mentions = (symbol: string, text: string) => hits(symbol, TESTS.get(symbol) ?? [], text);
