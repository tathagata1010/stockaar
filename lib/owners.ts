// Everyone named in a company's quarterly ownership filing: promoters, and any outsider with
// one percent or more. From these the whole market can be read the other way round: what
// does this fund, insurer or person own? Two filings per company, so changes show as well.
import { cache } from "react";
import seed from "./owners-seed.json";
import { loadSnapshot } from "./snapshot-store";

export type OwnerKind = "promoter" | "fund" | "insurer" | "pension" | "foreign" | "government" | "institution" | "company" | "person" | "other";
export type Holding = {
  name: string;
  kind: OwnerKind;
  /** Percent of the company. */
  pct: number;
  /** The same a quarter earlier. Null: not named then, so below one percent or not there. */
  was: number | null;
};
/** `gone`: named a quarter earlier and not now, so sold, or fell below one percent. */
export type Owners = {
  at: string; before: string | null; holders: Holding[]; gone: { name: string; kind: OwnerKind; was: number }[]; url?: string;
  /** Percent held by all promoters together, at `at` and at `before`, as NSE lists it. */
  promoters?: [now: number, was: number | null];
};
/** Owners by company. */
export type OwnersFile = Record<string, Owners>;

export const OWNERS_KEY = "owners:v1";
const SEED = seed as unknown as OwnersFile;
let joined: { newer: OwnersFile; out: OwnersFile } | null = null;
export const getOwners = cache(async (): Promise<OwnersFile> => {
  const newer = await loadSnapshot<OwnersFile>(OWNERS_KEY).catch(() => null);
  if (!newer) return SEED;
  if (joined?.newer !== newer) joined = { newer, out: { ...SEED, ...newer } };
  return joined.out;
});

const KINDS: [RegExp, OwnerKind][] = [
  [/MutualFund|AlternateInvestment|VentureCapital|Sovereign.*Domestic/i, "fund"],
  [/Insurance/i, "insurer"],
  [/Provident|Pension/i, "pension"],
  [/Foreign|NonResident|Overseas/i, "foreign"],
  [/Government|President/i, "government"],
  [/Bank|FinancialInstitution|NBFC|InstitutionsDomestic|AssetReconstruction/i, "institution"],
  [/BodiesCorporate/i, "company"],
  [/Individual|Director|KeyManagerial|HinduUndivided/i, "person"],
];
/** Rows that name a class of holder, not a holder. */
const CLASS_ROW = /^(foreign (institutional|portfolio) investors?|clearing (members?|house)|bodies corporates?|body corporates?|h\.?u\.?f\.?|hindu undivided.*|n\.?r\.?i\.?s?|non[- ]resident.*|trusts?|employees?|others?|llp|firms?|partnership.*|resident individuals?|individuals?|unclaimed.*|.*suspense.*|.*unclaimed.*|investor education.*|iepf.*|nil|na|n\.a\.?|-+|0)$/i;
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const KEEP_UPPER = /^(BP|FMR|LIC|SBI|HDFC|ICICI|UTI|DSP|HSBC|NPS|AIF|ETF|LLP|LLC|PLC|BNP|UBS|JP|GQG|HUF|USA|UK|II|III|IV|IDBI|IIFL|LTD|NTPC|ONGC|BNY|CLSA|PTE|MF)$/;
/** Filings shout names in capitals. */
export function tidyName(raw: string): string {
  const s = decode(raw).replace(/\s*[-–]?\s*\$+$/, "");
  const known = (t: string) => t.replace(/\b(sbi|uti|etf|lic|hdfc|icici|dsp|nps|hsbc)\b/gi, (w) => w.toUpperCase());
  if (s !== s.toUpperCase()) return known(s);
  return known(s.split(" ").map((w) => (KEEP_UPPER.test(w.replace(/[^A-Z]/g, "")) || /\d/.test(w) || /^([A-Z]\.)+[A-Z]?$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase().replace(/([-(/.&'])([a-z])/g, (_, p: string, c: string) => (p === "'" ? p + c : p + c.toUpperCase())))).join(" ").replace(/\b(Of|And|The|For|In)\b/g, (w, _g, i: number) => (i ? w.toLowerCase() : w)).replace(/\bLTD\b/g, "Ltd"));
}

export type ParsedOwners = { at: string; holders: { name: string; kind: OwnerKind; pct: number }[] };
/** Reads one quarterly ownership filing. */
export function parseOwners(xml: string): ParsedOwners | null {
  const facts = new Map<string, Map<string, string>>();
  for (const m of xml.matchAll(/<[\w-]+:(NameOfTheShareholder|TypeOfPromoterShareholding|ShareholdingAsAPercentageOfTotalNumberOfShares|DateOfReport|CategoryOfOther\w*)\s[^>]*?contextRef="([^"]+)"[^>]*>([^<]*)</g)) {
    const at = facts.get(m[2]) ?? new Map<string, string>();
    if (!at.has(m[1])) at.set(m[1], m[3].trim());
    facts.set(m[2], at);
  }
  const at = [...facts.values()].map((f) => f.get("DateOfReport")).find(Boolean) ?? xml.match(/id="(?:MainI|OneI)"[\s\S]{0,400}?<[\w:]*instant>\s*([\d-]{10})/)?.[1];
  if (!at) return null;
  const PCT = "ShareholdingAsAPercentageOfTotalNumberOfShares";
  // Some companies file 0.21 for 21%, others 21.
  let largest = 0;
  for (const f of facts.values()) largest = Math.max(largest, Number(f.get(PCT)) || 0);
  const scale = largest > 1.5 ? 1 : 100;
  const found = new Map<string, { name: string; kind: OwnerKind; pct: number }>();
  for (const [context, f] of facts) {
    const raw = f.get("NameOfTheShareholder");
    if (!raw) continue;
    const own = context.replace(/^D_/, "");
    const pct = Number(f.get(PCT) ?? facts.get(own)?.get(PCT)) * scale;
    const name = tidyName(raw);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100 || name.length < 3 || CLASS_ROW.test(name)) continue;
    const promoter = f.has("TypeOfPromoterShareholding");
    // Everyone else is named only from one percent. Promoters are named down to nothing.
    if (pct < (promoter ? 0.5 : 0.95)) continue;
    const kind = promoter ? "promoter" : (KINDS.find(([re]) => re.test(own))?.[1] ?? "other");
    const key = `${kind === "promoter"}|${ownerKey(name)}`;
    const had = found.get(key);
    // One holder with several accounts is listed once for each.
    if (had) had.pct += pct; else found.set(key, { name, kind, pct });
  }
  const holders = [...found.values()].map((h) => ({ ...h, pct: Number(h.pct.toFixed(2)) })).sort((a, b) => b.pct - a.pct);
  return { at, holders };
}

/** Sets two quarters beside each other, by owner. */
export function joinQuarters(now: ParsedOwners, then: ParsedOwners | null, url?: string): Owners {
  const same = (a: { name: string; kind: OwnerKind }, b: { name: string; kind: OwnerKind }) => (a.kind === "promoter") === (b.kind === "promoter") && ownerKey(a.name) === ownerKey(b.name);
  return {
    at: now.at, before: then?.at ?? null, url,
    holders: now.holders.map((h) => ({ ...h, was: then?.holders.find((t) => same(t, h))?.pct ?? null })),
    gone: (then?.holders ?? []).filter((t) => t.kind !== "promoter" && !now.holders.some((h) => same(h, t))).map((t) => ({ name: t.name, kind: t.kind, was: t.pct })),
  };
}

const HOUSES: [RegExp, string][] = [
  [/^sbi\b/i, "SBI Mutual Fund"], [/^hdfc\b(?!.*life)/i, "HDFC Mutual Fund"], [/^icici pru\w*\b(?!.*life ins)/i, "ICICI Prudential Mutual Fund"], [/^nippon\b/i, "Nippon India Mutual Fund"], [/^kotak\b/i, "Kotak Mutual Fund"], [/^axis\b/i, "Axis Mutual Fund"], [/^mirae\b/i, "Mirae Asset Mutual Fund"], [/^uti\b/i, "UTI Mutual Fund"], [/^dsp\b/i, "DSP Mutual Fund"], [/^franklin\b/i, "Franklin Templeton Mutual Fund"], [/^aditya birla\b/i, "Aditya Birla Sun Life Mutual Fund"], [/^tata\b/i, "Tata Mutual Fund"], [/^canara\b/i, "Canara Robeco Mutual Fund"], [/^invesco\b/i, "Invesco India Mutual Fund"], [/^motilal\b/i, "Motilal Oswal Mutual Fund"], [/^quant\b/i, "Quant Mutual Fund"], [/^(parag parikh|ppfas)\b/i, "Parag Parikh Mutual Fund"], [/^edelweiss\b/i, "Edelweiss Mutual Fund"], [/^bandhan\b/i, "Bandhan Mutual Fund"], [/^hsbc\b/i, "HSBC Mutual Fund"], [/^sundaram\b/i, "Sundaram Mutual Fund"], [/^lic mf\b/i, "LIC Mutual Fund"], [/^mahindra manulife\b/i, "Mahindra Manulife Mutual Fund"], [/^(baroda bnp|bnp)\b/i, "Baroda BNP Paribas Mutual Fund"], [/^whiteoak\b/i, "WhiteOak Capital Mutual Fund"], [/^pgim\b/i, "PGIM India Mutual Fund"], [/^360 one\b/i, "360 ONE Mutual Fund"], [/^iti\b/i, "ITI Mutual Fund"], [/^union\b/i, "Union Mutual Fund"], [/^bank of india\b/i, "Bank of India Mutual Fund"],
];
/** The one name an owner is listed under. A fund house files a line for each of its schemes. */
export function ownerName(name: string, kind: OwnerKind): string {
  // LIC files its policyholders' funds under some fifty names. Its mutual fund is another company.
  if (/^(life insurance corp|lici\b|lic i\b|lic of india\b)/i.test(name) || (kind === "insurer" && /^lic\b(?! mf)/i.test(name))) return "Life Insurance Corporation of India";
  if (kind === "pension" && /^nps\b/i.test(name)) return "NPS Trust";
  // Every insurer lists its policyholders' funds one by one.
  const insurer = kind === "promoter" ? null : /^.{2,40}?\blife insurance\b/i.exec(name);
  if (insurer) return insurer[0].replace(/\b(aia|sbi|hdfc|icici)\b/gi, (w) => w.toUpperCase());
  if (kind === "fund") { const house = HOUSES.find(([re]) => re.test(name))?.[1]; if (house) return house; }
  if (/^abu dhabi investment authority\b/i.test(name)) return "Abu Dhabi Investment Authority";
  return name.replace(/,\s*A\s+Ser[a-z]*\b.*$/i, "").replace(/\s*\((including|consolidated)\b.*$/i, "");
}
/** Many filings cut a name off at forty or fifty letters. */
export const CUT_AT = 38;
/** The whole name for each one that was cut off, when only one longer name starts that way. */
export function wholeNames(names: Iterable<string>): Map<string, string> {
  const sorted = [...new Set(names)].map((n) => ({ n, low: n.toLowerCase() })).sort((a, b) => (a.low < b.low ? -1 : a.low > b.low ? 1 : 0));
  const out = new Map<string, string>();
  sorted.forEach(({ n, low }, i) => {
    if (n.length < CUT_AT) return;
    const longer = [];
    for (let j = i + 1; j < sorted.length && sorted[j].low.startsWith(low); j++) longer.push(sorted[j]);
    const last = longer.reduce((a, b) => (b.n.length > a.n.length ? b : a), { n, low });
    if (longer.length && longer.every((x) => last.low.startsWith(x.low))) out.set(n, last.n);
  });
  return out;
}
/**
 * Same words in any order. "Rekha Jhunjhunwala" and "Rekha Rakesh Jhunjhunwala" stay apart:
 * joining names that only look alike would credit one person with another's shares.
 */
export const ownerKey = (name: string) => name.toLowerCase().replace(/&/g, " and ").replace(/\b(mr|mrs|ms|dr|shri|smt|m\/s|limited|ltd|private|pvt|the)\b\.?/g, " ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").sort().join("-");
export const ownerSlug = (name: string) => name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

/** `fresh` marks a stake that was not named a quarter earlier although that filing exists. */
export type OwnerStake = { symbol: string; pct: number; was: number | null; at: string; promoter: boolean; fresh: boolean };
export type Owner = { name: string; slug: string; kind: OwnerKind; stakes: OwnerStake[]; gone: { symbol: string; was: number }[] };

/** The same filings read by owner instead of by company. */
export function byOwner(file: OwnersFile): Map<string, Owner> {
  const owners = new Map<string, Owner>();
  const keys = new Map<string, string>();
  const whole = wholeNames(Object.values(file).flatMap((o) => o.holders.map((h) => ownerName(h.name, h.kind))));
  const listed = (name: string, kind: OwnerKind) => { const n = ownerName(name, kind); return whole.get(n) ?? n; };
  for (const [symbol, o] of Object.entries(file)) {
    for (const h of o.holders) {
      const name = listed(h.name, h.kind);
      const key = ownerKey(name);
      const slug = keys.get(key) ?? ownerSlug(name);
      if (!slug) continue;
      keys.set(key, slug);
      const owner = owners.get(slug) ?? { name, slug, kind: h.kind, stakes: [], gone: [] };
      if (owner.kind === "promoter" && h.kind !== "promoter") owner.kind = h.kind;
      const held = owner.stakes.find((s) => s.symbol === symbol && s.promoter === (h.kind === "promoter"));
      // Schemes of one fund house add up. An earlier figure counts only if every part has one.
      if (held) { held.pct = Number((held.pct + h.pct).toFixed(2)); held.was = held.was === null || h.was === null ? null : Number((held.was + h.was).toFixed(2)); held.fresh &&= h.was === null; }
      else owner.stakes.push({ symbol, pct: h.pct, was: h.was, at: o.at, promoter: h.kind === "promoter", fresh: h.was === null && o.before !== null });
      owners.set(slug, owner);
    }
  }
  for (const [symbol, o] of Object.entries(file)) for (const g of o.gone) {
    const owner = owners.get(keys.get(ownerKey(listed(g.name, g.kind))) ?? "");
    // One scheme of a fund house leaving is not the house leaving.
    if (owner && !owner.stakes.some((s) => s.symbol === symbol)) owner.gone.push({ symbol, was: g.was });
  }
  return owners;
}

/** Owners whose name holds every word typed. Those with more companies come first. */
export function findOwners(owners: Iterable<Owner>, query: string, limit = 40): Owner[] {
  const words = query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length || words.join("").length < 3) return [];
  return [...owners].filter((o) => { const name = ` ${o.name.toLowerCase().replace(/[^a-z0-9]+/g, " ")}`; return words.every((w) => name.includes(` ${w}`)); })
    .sort((a, b) => b.stakes.length - a.stakes.length || a.name.localeCompare(b.name)).slice(0, limit);
}

export const KIND_WORDS: Record<OwnerKind, string> = { promoter: "Promoter", fund: "Fund", insurer: "Insurer", pension: "Pension fund", foreign: "Foreign investor", government: "Government", institution: "Bank or lender", company: "Company", person: "Individual", other: "Other" };
