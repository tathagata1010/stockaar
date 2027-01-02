// Notices a promoter or large holder must file when it crosses five percent of a company, or
// moves by two percent since its last notice (SEBI's takeover rules, regulation 29). They
// arrive within days, long before the quarterly ownership filing shows the same change.
import { cache } from "react";
import { alike } from "./filed-results";
import { NSE_SYMBOLS } from "./nse-symbols";
import { ownerKey, ownerName, tidyName, type Owners } from "./owners";
import { getNseCookie, NSE_UA } from "./shareholding";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import seed from "./stake-changes-seed.json";
import { NSE_SITE } from "./nse-site";

/** Bought or sold on the exchange; passed within a group or family; new shares; anything else, such as a gift. */
export type How = "market" | "within" | "issue" | "other";
export type StakeNote = { who: string; promoter: boolean; /** Percent of the company, minus for a sale. */ change: number; after: number; how: How; /** Last day of the trades. */ on: string; filed: string };
export type StakesFile = Record<string, StakeNote[]>;
/** A row of NSE's list. Its names are NSE's own spelling. */
export type RawNote = { symbol: string; acquirerName: string; acqType?: string | null; acquisitionMode?: string | null; promoterType?: string | null; acquirerDate?: string | null; timestamp?: string | null; noOfShareAcq?: string | null; noOfShareSale?: string | null; noOfShareAft?: string | null; totAcqShare?: string | null; totSaleShare?: string | null; totAftShare?: string | null };

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const isoDay = (s: string | undefined | null): string | null => {
  const m = /(\d{1,2})-([A-Za-z]{3})-(\d{4})/.exec(s ?? "");
  const month = m ? MONTHS.indexOf(m[2].toUpperCase()) : -1;
  return m && month >= 0 ? `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
};
const num = (v: string | null | undefined) => { const n = Number(String(v ?? "").replace(/,/g, "")); return v && Number.isFinite(n) ? n : 0; };
const HOW: Record<string, How> = { "open market": "market", "inter-se transfer": "within", "preferential allotment": "issue", "rights issue": "issue", "public issue": "issue" };
/** These hold shares as security for a loan. Nobody bought or sold anything. */
const HOLDS_A_PLEDGE = /debenture|security (agent|trustee)|trusteeship|trustee services/i;

const FUND = /mutual fund|asset management|funds management|\bamc\b/i;
/** Some funds tick "promoter" on their own notice by mistake. None of these ever is one. */
const NEVER_PROMOTER = /mutual fund|asset management|funds management|\bamc\b|life insurance corporation/i;

export function holderName(raw: string, promoter: boolean): string {
  if (!promoter && FUND.test(raw)) { const house = ownerName(raw.trim(), "fund"); if (house !== raw.trim()) return house; }
  const short = raw
    .replace(/^funds under the management of\s+/i, "").replace(/\s+(karta\b|and its (direct|subsidiar|affiliat)).*$/i, "")
    .replace(/\s*\(\s*(through|on behalf|in its capacity|acting|as |now know|formerly|promoter of|investment manager|for and|along with).*$/i, "")
    .replace(/,?\s+(through|under|on behalf of|for and on behalf|acting through|along with)\s+.*$/i, "")
    .replace(/\s*\(["“][^)]*\)\s*$/, "").replace(/\s+-\s+FDI\b/i, "").replace(/\s+/g, " ").trim()
    .replace(/^((m\/s|mr|mrs|ms|dr|shri|smt)\.?\s+)+/i, "");
  const [first, ...more] = short.split(/,\s+/);
  const many = short.length > 45 && more.length > 0 && first.length > 5;
  const name = ownerName(tidyName(many ? first : short), "other").slice(0, 80);
  return name.charAt(0).toUpperCase() + name.slice(1) + (many ? " and others" : "");
}

/** Do the percentages agree with the numbers of shares beside them? Some rows were typed wrongly. */
function agrees(shares: number, pct: number, sharesAfter: number, after: number): boolean {
  if (!shares) return false;
  if (!sharesAfter || !after) return after === 0 && sharesAfter === 0 && pct <= 75; // All sold: nothing left to compare with.
  // `after` is rounded to two places, which matters when little is left.
  const lo = (shares / sharesAfter) * Math.max(after - 0.005, 0), hi = (shares / sharesAfter) * (after + 0.005);
  const slack = Math.max(0.05, pct * 0.15);
  return pct >= lo - slack && pct <= hi + slack;
}

const letters = (who: string) => who.toLowerCase().replace(/ and others$/, "").replace(/[^a-z0-9]/g, "");
const inBrackets = (short: string, long: string) => long.toLowerCase().includes(`(${short.toLowerCase()})`);
/** Two spellings of one name: "Agrawal" and "Agarwal", "TMHL" and "Tenneco Mauritius Holdings Limited (TMHL)". */
function sameName(a: string, b: string): boolean {
  const [x, y] = [letters(a), letters(b)];
  return alike(ownerKey(a), ownerKey(b)) || alike(x, y) || [...x].sort().join("") === [...y].sort().join("") || (Math.min(x.length, y.length) >= 8 && (x.startsWith(y) || y.startsWith(x))) || inBrackets(a, b) || inBrackets(b, a);
}
/** A corrected notice repeats the first, sometimes with the name or the last digit changed. */
const sameNote = (a: StakeNote, b: StakeNote) => a.on === b.on && Math.abs(a.change - b.change) < 0.025 && a.after === b.after && sameName(a.who, b.who);
/** Adds a notice, or joins it to the one it repeats. */
function add(list: StakeNote[], n: StakeNote) {
  const i = list.findIndex((x) => sameNote(x, n));
  if (i < 0) { list.push(n); return; }
  const had = list[i];
  const who = inBrackets(had.who, n.who) ? n.who : inBrackets(n.who, had.who) || had.who.length <= n.who.length ? had.who : n.who;
  list[i] = { ...had, who, promoter: had.promoter || n.promoter };
}
const TOGETHER = 4;
/** One notice for a whole group is listed once for each member, with the group's figures on every line. */
function joint(list: StakeNote[]): StakeNote[] {
  const same = (a: StakeNote) => list.filter((b) => b.on === a.on && b.change === a.change && b.after === a.after && b.promoter === a.promoter);
  return list.flatMap((n) => { const all = same(n); return all.length < TOGETHER ? [n] : all[0] === n ? [{ ...n, who: / and others$/.test(n.who) ? n.who : `${n.who} and others` }] : []; });
}
const newestFirst = (a: StakeNote, b: StakeNote) => b.on.localeCompare(a.on) || b.filed.localeCompare(a.filed) || Math.abs(b.change) - Math.abs(a.change);

/** Pure, so it can be tested. Only rows that hold together, each once. */
export function parseStakes(rows: RawNote[], known: Set<string> = new Set(NSE_SYMBOLS.map((e) => e.symbol))): StakesFile {
  const out: StakesFile = {};
  for (const r of rows) {
    if (!known.has(r.symbol) || !r.acquirerName || HOLDS_A_PLEDGE.test(r.acquirerName) || !/^equity/i.test(r.acqType ?? "")) continue;
    const bought = num(r.totAcqShare), sold = num(r.totSaleShare), after = num(r.totAftShare);
    const change = Number((bought - sold).toFixed(2));
    const filed = isoDay(r.timestamp);
    if (!filed || Math.abs(change) < 0.01 || after > 100) continue;
    if (!agrees(bought ? num(r.noOfShareAcq) : num(r.noOfShareSale), bought || sold, num(r.noOfShareAft), after)) continue;
    const last = isoDay((r.acquirerDate ?? "").split(/\bto\b/i).pop());
    const promoter = r.promoterType === "Y" && !NEVER_PROMOTER.test(r.acquirerName);
    const note: StakeNote = { who: holderName(r.acquirerName, promoter), promoter, change, after, how: HOW[(r.acquisitionMode ?? "").trim().toLowerCase()] ?? "other", on: last && last <= filed ? last : filed, filed };
    add((out[r.symbol] ??= []), note);
  }
  for (const symbol of Object.keys(out)) out[symbol] = joint(out[symbol]).sort(newestFirst);
  return out;
}

const KEEP_DAYS = 370;
const dayBefore = (now: number, days: number) => new Date(now - days * 86_400_000).toISOString().slice(0, 10);
export function joinStakes(base: StakesFile, fresh: StakesFile, now = Date.now()): StakesFile {
  const from = dayBefore(now, KEEP_DAYS);
  const out: StakesFile = {};
  for (const symbol of new Set([...Object.keys(base), ...Object.keys(fresh)])) {
    const list: StakeNote[] = [];
    for (const n of [...(base[symbol] ?? []), ...(fresh[symbol] ?? [])]) if (n.filed >= from) add(list, n);
    if (list.length) out[symbol] = list.sort(newestFirst);
  }
  return out;
}

const KEY = "stakes:v1";
const SEED = seed as unknown as StakesFile;
let joined: { fresh: StakesFile; out: StakesFile } | null = null;
export const getStakes = cache(async (): Promise<StakesFile> => {
  const fresh = await loadSnapshot<StakesFile>(KEY, 1800).catch(() => null);
  if (!fresh) return SEED;
  if (joined?.fresh !== fresh) joined = { fresh, out: joinStakes(SEED, fresh) };
  return joined.out;
});

export const STAKES_PAGE = `${NSE_SITE}/companies-listing/corporate-filings-regulation-29`;
const slashDay = (ms: number) => { const [y, m, d] = new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10).split("-"); return `${d}-${m}-${y}`; };
export const stakesUrl = (from: number, to: number) => `${NSE_SITE}/api/corporate-sast-reg29?index=equities&from_date=${slashDay(from)}&to_date=${slashDay(to)}`;
async function nseJson(url: string): Promise<unknown> {
  const cookie = await getNseCookie();
  const res = await fetch(url, { headers: { "User-Agent": NSE_UA, Accept: "application/json, text/plain, */*", Referer: STAKES_PAGE, ...(cookie ? { Cookie: cookie } : {}) }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  return res.ok ? res.json() : null;
}
/** One request for the past ten days, made by the job that already collects NSE's filings. */
export async function refreshStakes(get: (url: string) => Promise<unknown> = nseJson): Promise<number> {
  const reply = await get(stakesUrl(Date.now() - 10 * 86_400_000, Date.now()));
  const rows = Array.isArray(reply) ? reply : (reply as { data?: unknown } | null)?.data;
  if (!Array.isArray(rows)) return 0;
  const held = (await loadSnapshot<StakesFile>(KEY, 60).catch(() => null)) ?? {};
  const next = joinStakes(held, parseStakes(rows as RawNote[]));
  const count = (f: StakesFile) => Object.values(f).reduce((n, l) => n + l.length, 0);
  const added = count(next) - count(held);
  if (added > 0) await saveSnapshot(KEY, next, KEEP_DAYS * 86_400, 1800);
  return added;
}

export type PromoterNet = { /** Percent of the company, minus when they sold more. */ net: number; notices: number; last: string };
/** Beyond this in a year they must offer to buy from everyone, so a larger "open market" purchase is a takeover or a transfer. */
const MOST_BOUGHT = 5;
/** Never more than the limit, and nothing when the two disagree on the direction. */
const within = (net: number, limit: number) => (net > 0 ? Math.max(0, Math.min(net, limit)) : Math.min(0, Math.max(net, limit)));
/**
 * What promoters bought on the exchange less what they sold there. Companies often write
 * "open market" for shares that only moved from one promoter to another, so the figure is
 * never larger than the change in what all of them hold together: by their own notices, and
 * by the quarterly filing for the quarter it covers.
 */
export function promoterNet(notes: StakeNote[] | undefined, filed?: Owners, days = 183, now = Date.now()): PromoterNet | null {
  const from = dayBefore(now, days);
  const own = (notes ?? []).filter((n) => n.promoter && n.how !== "issue" && n.on >= from);
  const market = (n: StakeNote) => n.how === "market" && n.change <= MOST_BOUGHT;
  const traded = own.filter(market);
  if (!traded.length) return null;
  const sum = (l: StakeNote[]) => l.reduce((s, n) => s + n.change, 0);
  const part = (l: StakeNote[]) => within(sum(l.filter(market)), sum(l));
  const [held, was] = filed?.promoters ?? [];
  const covered = (n: StakeNote) => held !== undefined && was != null && filed!.before !== null && n.on > filed!.before && n.on <= filed!.at;
  const net = part(own.filter((n) => !covered(n))) + (own.some(covered) ? within(part(own.filter(covered)), held! - was!) : 0);
  return { net: Number(net.toFixed(2)), notices: traded.length, last: traded.reduce((d, n) => (n.on > d ? n.on : d), "") };
}

export function howWords(n: StakeNote): string {
  const got = n.change > 0;
  if (n.how === "market") return got ? "bought on the exchange" : "sold on the exchange";
  if (n.how === "within") return got ? "received from its own group or family" : "passed to its own group or family";
  if (n.how === "issue") return got ? "received in an issue of shares" : "gave up in an issue of shares";
  return got ? "gained outside the exchange" : "gave up outside the exchange";
}
