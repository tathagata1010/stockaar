// Small text helpers for posts: numbers, dates in IST, the length each network
// counts, and the guard every post passes before it can be published.

export const DISCLAIMER = "For informational purposes only. Not investment advice.";

// ---------------------------------------------------------------- numbers

/** What a figure becomes once rounded, so that -0.02 reads as 0.0 and not as a fall. */
const shown = (n: number, digits: number) => Number(n.toFixed(digits)) || 0;
export const signed = (n: number, digits = 1) => `${shown(n, digits) > 0 ? "+" : shown(n, digits) < 0 ? "−" : ""}${Math.abs(n).toFixed(digits)}%`;
/** "rose 1.2%" or "fell 0.4%". */
export const moved = (n: number, digits = 1) => `${shown(n, digits) > 0 ? "rose" : shown(n, digits) < 0 ? "fell" : "moved"} ${Math.abs(n).toFixed(digits)}%`;
export const groupNum = (n: number, digits = 0) => n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Rupees as people in India say them: ₹4.1 lakh crore, ₹8,250 crore. Input in rupees. */
export function crore(rupees: number): string {
  const cr = rupees / 1e7;
  if (cr >= 1e5) return `₹${(cr / 1e5).toFixed(2).replace(/\.?0+$/, "")} lakh crore`;
  return `₹${groupNum(Math.round(cr))} crore`;
}

// ---------------------------------------------------------------- dates (IST)

const IST_MS = 5.5 * 3_600_000;
/** YYYY-MM-DD in India. */
export const istDate = (ms: number = Date.now()) => new Date(ms + IST_MS).toISOString().slice(0, 10);
const atNoon = (day: string) => new Date(`${day}T12:00:00Z`);
export const weekday = (day: string) => atNoon(day).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
/** "Mon 21 Dec 2026". */
export const shortDay = (day: string) => atNoon(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "21 December 2026". */
export const longDay = (day: string) => atNoon(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const monthName = (day: string) => atNoon(day).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export function addDays(day: string, n: number): string {
  const d = atNoon(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The weekday before this date: Friday for a Monday. */
export function previousWeekday(day: string): string {
  let d = addDays(day, -1);
  while ([0, 6].includes(atNoon(d).getUTCDay())) d = addDays(d, -1);
  return d;
}

// ---------------------------------------------------------------- lengths

/** X counts most Latin, punctuation and quote marks as one and everything else as two; every link as 23. */
export function xLength(text: string): number {
  let n = 0;
  const withoutLinks = text.replace(/https?:\/\/\S+/g, () => {
    n += 23;
    return "";
  });
  for (const ch of withoutLinks) {
    const c = ch.codePointAt(0)!;
    const light = c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247);
    n += light ? 1 : 2;
  }
  return n;
}

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
/** What Bluesky counts: characters as a reader sees them. */
export const graphemes = (text: string) => (segmenter ? [...segmenter.segment(text)].length : [...text].length);

/** Mastodon counts every link as 23 characters. */
export const mastodonLength = (text: string) => [...text.replace(/https?:\/\/\S+/g, "x".repeat(23))].length;

export function clip(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  const cut = chars.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–—-]+$/, "")}…`;
}

// ---------------------------------------------------------------- the guard

// Words that turn information into advice, claims the site cannot prove, and
// phrases the launch notes rule out. A quote from a company may use "sell" about
// its own products, so quotes are checked with the narrower QUOTE_RULES.
// `ours: true` rules apply only to words we write, not to a company's own words.
const RULES: { re: RegExp; why: string; ours?: boolean }[] = [
  { re: /\b(buy|buying|sell|selling|accumulate|book profits?|exit now|stop[- ]?loss|entry point)\b/i, why: "trading call", ours: true },
  { re: /\b(buy|sell) (?:the|this|these|our) (?:stock|share)s?\b/i, why: "trading call" },
  { re: /\b(price target|target price|target of ₹|upside of|downside of)\b/i, why: "price prediction" },
  { re: /\b(?:stock|share|price)s? (?:will|could|may) (?:rise|fall|go up|go down|double|hit)\b/i, why: "price prediction" },
  { re: /\b(will (?:rise|fall|go up|go down|double))\b/i, why: "prediction", ours: true },
  { re: /\b(recommend(?:ed|s|ation)?|should (?:you )?(?:invest|own|hold)|must[- ]own|top picks?|best stocks?)\b/i, why: "recommendation" },
  { re: /\b(multibagger|multi-bagger|sure[- ]?shot|guaranteed returns?|risk[- ]free|jackpot|to the moon)\b/i, why: "hype" },
  { re: /\b(no\.? 1|number one|india'?s best)\b|(?:^|\s)#1\b/i, why: "unprovable claim" },
  { re: /\breal[- ]time\b/i, why: "prices can be 15 minutes late", ours: true },
  { re: /\bsebi[- ](?:registered|approved|compliant)\b/i, why: "regulatory claim" },
];

/** Problems with a piece of text; empty means it may be published. Pass `quote` for a company's own words. */
export function problems(text: string, opts: { quote?: boolean } = {}): string[] {
  return RULES.filter((r) => !(opts.quote && r.ours)).flatMap((r) => {
    const m = text.match(r.re);
    return m ? [`${r.why}: "${m[0]}"`] : [];
  });
}

export const isClean = (text: string, opts: { quote?: boolean } = {}) => problems(text, opts).length === 0;

/** Straight quotes become curly ones, and runs of space collapse, so quotes look the same everywhere. */
export function tidyQuote(s: string, max = 180): string {
  const flat = s.replace(/\s+/g, " ").replace(/^["“”']+|["“”']+$/g, "").trim();
  return clip(flat, max);
}

/** Hashtags without the #, safe for every network. */
export const tag = (s: string) => s.replace(/[^A-Za-z0-9]/g, "");
