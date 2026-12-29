// Results as each company filed them with NSE: about nine financial years, the last ten
// quarters, and sales and profit for every business segment. These are the official
// figures; Yahoo's quarterly ones are sometimes wrong (it had Titan's September 2026 profit
// at 1,572 crore when the filing says 2,393). Collected by `npm run results` into
// lib/filed-results-seed.json. Amounts are in crore rupees.
import { cache } from "react";
import { loadSnapshot } from "./snapshot-store";

export type FiledPeriod = {
  /** Closing date, such as "2026-09-30". */
  end: string;
  /** Sales, or total income for a bank and net premium for an insurer. */
  s: number | null;
  /** Net profit that belongs to the company's own shareholders. */
  p: number | null;
  /** Other income, finance costs, depreciation, profit before tax, tax and one-off items. */
  o?: number; f?: number; d?: number; b?: number; t?: number; x?: number;
};
export type SegmentPeriod = { end: string; rev: (number | null)[]; pft: (number | null)[] };
export type Filed = {
  basis: "consolidated" | "standalone";
  years: FiledPeriod[];
  quarters: FiledPeriod[];
  seg?: { names: string[]; years: SegmentPeriod[]; quarters: SegmentPeriod[] };
  /** The newest filing as a readable page on NSE. */
  url?: string;
};
export type ParsedFiling = { periods: { days: number; period: FiledPeriod }[]; segments: { days: number; end: string; name: string; rev: number | null; pft: number | null }[] };

const CRORE = 1e7;
const round = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v) : Math.round(v * 100) / 100);
const FIRST = <T,>(...xs: (T | null | undefined)[]) => xs.find((x) => x !== null && x !== undefined) ?? null;
/** The filing form lets companies call the rest of the total a segment. It is not a business. */
const NOT_A_BUSINESS = /^(?:un[- ]?alloc|corporate\b.*(?:un-?alloc|others?$)|corporate$|inter[- ]?segment|elimination|exceptional|less\b|total\b|add\b|reconcil)/i;
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

/** Tax between a refund of half the profit and three fifths of it. Anything else is a slip in the filing. */
const taxIsReal = (tax: number, before: number) => before !== 0 && tax / before > -0.5 && tax / before < 0.6;

/**
 * Net profit, when a filing's own lines disagree. `own` is the parent's share, `whole` the
 * group's, `left` what tax leaves of the profit before it. A slip in one line is common:
 * Wabag once filed 16 crore as its share of 295, Asian Paints 9,167 as the group's 3,085.
 */
export function believable(own: number | null, whole: number | null, left: number | null, bank: boolean): number | null {
  const near = (a: number, b: number) => Math.sign(a) === Math.sign(b) && Math.abs(a) >= Math.abs(b) * 0.4 && Math.abs(a) <= Math.abs(b) * 1.6;
  let p = own && (whole === null || near(own, whole)) ? own : whole;
  if (own && whole !== null && !near(own, whole)) p = left === null ? (Math.abs(own) < Math.abs(whole) ? own : whole) : Math.abs(own - left) < Math.abs(whole - left) ? own : whole;
  // A bank has no sale of a business to explain a gap, so what tax leaves is the check.
  return bank && p !== null && left !== null && !near(p, left) ? left : p;
}

/** The first day of the period of `n` months that closes on `end`. */
function monthsBefore(end: string, n: number): string {
  const d = new Date(`${end}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n + 1, 1)).toISOString().slice(0, 10);
}

/** Reads one XBRL file. Only the shapes NSE uses, so no XML parser is needed for 15,000 files. */
export function parseFiling(xml: string): ParsedFiling {
  const spans = new Map<string, { start: string; end: string; split: boolean }>();
  for (const m of xml.matchAll(/<(?:xbrli:)?context\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/(?:xbrli:)?context>/g)) {
    const start = m[2].match(/startDate>\s*([\d-]{10})/)?.[1];
    const end = m[2].match(/endDate>\s*([\d-]{10})/)?.[1];
    if (start && end) spans.set(m[1], { start, end, split: /explicitMember|typedMember/.test(m[2]) });
  }
  const facts = new Map<string, Map<string, string>>();
  for (const m of xml.matchAll(/<[\w-]+:(\w+)\s[^>]*?contextRef="([^"]+)"[^>]*>([^<]*)</g)) {
    const at = facts.get(m[2]) ?? new Map<string, string>();
    if (!at.has(m[1])) at.set(m[1], m[3]);
    facts.set(m[2], at);
  }
  // NSE's form has fixed columns: "One…" is the quarter, "Four…" the year so far. Older
  // files leave their dates out, or give both the quarter's, so go by the reporting dates
  // written inside each column, and for the year's by the start of the financial year.
  const opened = xml.match(/DateOfStartOfFinancialYear[^>]*>\s*([\d-]{10})/)?.[1];
  const column = (id: "OneD" | "FourD") => {
    const own = facts.get(id);
    const end = own?.get("DateOfEndOfReportingPeriod")?.trim() || spans.get(id)?.end;
    if (!end) return null;
    // Banks' older files give only the closing date.
    const start = own?.get("DateOfStartOfReportingPeriod")?.trim() || spans.get(id)?.start
      || [...spans].find(([k]) => k.startsWith("One"))?.[1].start || monthsBefore(end, 3);
    return { start, end };
  };
  const quarter = column("OneD"), soFar = column("FourD");
  if (quarter && soFar && soFar.start === quarter.start && soFar.end === quarter.end) {
    const year = Number(soFar.end.slice(0, 4)) - (soFar.end.slice(5, 7) <= "03" ? 1 : 0);
    soFar.start = opened && opened < soFar.end ? opened : `${year}-04-01`;
  }
  for (const id of facts.keys()) {
    const from = id.startsWith("One") ? quarter : id.startsWith("Four") ? soFar : null;
    // A column of its own holds one moment in time, not a period, when it has no dates.
    if (from && (spans.has(id) || id === "OneD" || id === "FourD")) spans.set(id, { ...from, split: spans.get(id)?.split ?? false });
  }
  const days = (c: string) => { const s = spans.get(c)!; return Math.round((Date.parse(s.end) - Date.parse(s.start)) / 86_400_000) + 1; };

  const periods: ParsedFiling["periods"] = [];
  const segments = new Map<string, ParsedFiling["segments"][number]>();
  for (const [c, f] of facts) {
    if (!spans.has(c)) continue;
    const num = (k: string): number | null => { const v = f.get(k); const n = v === undefined || v.trim() === "" ? NaN : Number(v); return Number.isFinite(n) ? n / CRORE : null; };
    if (spans.get(c)!.split) {
      const name = f.get("DescriptionOfReportableSegment");
      if (!name || !decode(name) || NOT_A_BUSINESS.test(decode(name))) continue;
      const rev = num("SegmentRevenue");
      const pft = FIRST(num("SegmentProfitLossBeforeTaxAndFinanceCosts"), num("SegmentProfitBeforeTax"), num("SegmentProfitLossBeforeTax"));
      if (rev === null && pft === null) continue;
      const key = `${spans.get(c)!.start}|${spans.get(c)!.end}|${segmentKey(name)}`;
      const had = segments.get(key);
      segments.set(key, { days: days(c), end: spans.get(c)!.end, name: had?.name ?? decode(name).slice(0, 80), rev: FIRST(had?.rev, rev), pft: FIRST(had?.pft, pft) });
      continue;
    }
    const bank = f.has("InterestEarned") && !f.has("RevenueFromOperations");
    const s = bank ? num("Income") : FIRST(num("RevenueFromOperations"), num("NetPremiumIncome"), num("NetPremiumWritten"), num("PremiumEarnedNet"), num("Income"));
    // The parent's own share when the filing splits it out. Some leave that line at zero or
    // file something else in it, so it has to be believable beside the whole: even groups
    // that own little more than half of their businesses keep over 40% of the profit.
    const own = num("ProfitOrLossAttributableToOwnersOfParent");
    const whole = FIRST(num("ProfitLossForPeriod"), num("ProfitLossAfterTaxesMinorityInterestAndShareOfProfitLossOfAssociates"), num("ProfitLossForThePeriod"), num("ProfitLossAfterTaxAndExtraordinaryItems"), num("ProfitLossAfterTax"), num("NetProfitLossForThePeriod"));
    const before = FIRST(num("ProfitBeforeTax"), num("ProfitLossFromOrdinaryActivitiesBeforeTax"), num("ProfitLossBeforeTax"));
    const tax = num("TaxExpense");
    const p = believable(own, whole, before !== null && tax !== null && taxIsReal(tax, before) ? before - tax : null, bank);
    if (!s && !p) continue; // An empty column, or one filled with zeros.
    const period: FiledPeriod = { end: spans.get(c)!.end, s: s === null ? null : round(s), p: p === null ? null : round(p) };
    const add = (k: "o" | "f" | "d" | "b" | "t" | "x", v: number | null) => { if (v !== null && Math.abs(v) >= 0.01) period[k] = round(v); };
    add("o", num("OtherIncome"));
    add("f", FIRST(num("FinanceCosts"), num("InterestExpended")));
    add("d", num("DepreciationDepletionAndAmortisationExpense"));
    add("b", before);
    add("t", tax);
    add("x", FIRST(num("ExceptionalItemsBeforeTax"), num("ExceptionalItems")));
    periods.push({ days: days(c), period });
  }
  return { periods, segments: [...segments.values()].map((x) => ({ ...x, rev: x.rev === null ? null : round(x.rev), pft: x.pft === null ? null : round(x.pft) })) };
}

/** "Jewellery ", "JEWELLERY" and "Jewellery*" are one segment. */
export const segmentKey = (name: string) => decode(name).toLowerCase().replace(/\bsegments?\b|\bbusiness(?:es)?\b|\bdivision\b/g, "").replace(/[^a-z0-9]+/g, "");

/** The same name give or take a typing slip: "fiancialservices" and "financialservices". */
export function alike(a: string, b: string): boolean {
  if (a === b) return true;
  const longest = Math.max(a.length, b.length);
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 3) return false;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= Math.max(1, Math.floor(longest / 8));
}

/**
 * Which of a filing's segments is which of today's. Companies reword them from one quarter
 * to the next ("Watches", "Watches & Wearables"), so after exact names come typing slips,
 * then one name inside the other, then the last one left on each side.
 */
export function matchNames(wanted: string[], found: string[]): (number | null)[] {
  const out: (number | null)[] = wanted.map(() => null);
  const free = new Set(found.keys());
  const tests: ((a: string, b: string) => boolean)[] = [
    (a, b) => a === b,
    alike,
    (a, b) => Math.min(a.length, b.length) >= 5 && (a.includes(b) || b.includes(a)),
  ];
  for (const test of tests) wanted.forEach((w, i) => {
    if (out[i] !== null) return;
    const fits = [...free].filter((j) => test(w, found[j]));
    if (fits.length === 1 || (fits.length > 1 && test === tests[0])) { out[i] = fits[0]; free.delete(fits[0]); }
  });
  const missing = out.flatMap((x, i) => (x === null ? [i] : []));
  if (missing.length === 1 && free.size === 1 && wanted.length === found.length) out[missing[0]] = [...free][0];
  return out;
}

const isQuarter = (days: number) => days >= 85 && days <= 95;
const isYear = (days: number) => days >= 360 && days <= 370;

const AMOUNTS = ["s", "p", "o", "f", "d", "b", "t", "x"] as const;
const middle = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/** Lakh for crore and the like: the ways a whole filing ends up in the wrong unit. */
const SLIPS = [100, 0.01, 1e5, 1e-5, 1e7, 1e-7];
/**
 * Puts right a filing typed in the wrong unit. Coromandel once filed a year's sales as 315
 * crore when it was 31,480. Sales a day must be off by one of the slips against the periods
 * around it, and so must a cost that hardly changes; a quiet quarter alone does not count.
 */
export function fixUnits(files: ParsedFiling[]): ParsedFiling[] {
  const all = files.flatMap((f, file) => f.periods.map((x) => ({ ...x, file, at: Date.parse(x.period.end) })));
  return files.map((f, file) => {
    const slip = (x: ParsedFiling["periods"][number]): number => {
      const near = all.filter((o) => o.file !== file && o.period.s && o.period.s > 0).sort((a, b) => Math.abs(a.at - Date.parse(x.period.end)) - Math.abs(b.at - Date.parse(x.period.end))).slice(0, 5);
      const off = (k: (typeof AMOUNTS)[number]) => {
        const rates = near.flatMap((o) => (o.period[k] ? [Math.abs(o.period[k]!) / o.days] : []));
        return x.period[k] && rates.length >= 3 ? Math.abs(x.period[k]!) / x.days / middle(rates) : null;
      };
      const sales = off("s");
      if (!sales || (sales > 0.15 && sales < 7)) return 1;
      const fits = (r: number | null, k: number, room: number) => r !== null && Math.abs(Math.log10(r * k)) < room;
      const far = SLIPS.find((k) => fits(sales, k, 0.25) && (["d", "f", "b"] as const).some((c) => fits(off(c), k, 0.35)));
      if (far) return far;
      // Marksans once filed a year of 2,623 crore as 262. A tenth is also what is left after a
      // business is sold, so sales, wear and profit must all be off by ten, and later periods back to size.
      const later = all.filter((o) => o.at > Date.parse(x.period.end) && o.period.s && o.period.s > 0).map((o) => o.period.s! / o.days);
      const back = later.length >= 2 ? x.period.s! / x.days / middle(later) : null;
      return [10, 0.1].find((k) => fits(sales, k, 0.12) && fits(back, k, 0.25) && fits(off("d"), k, 0.25) && fits(off("b"), k, 0.35)) ?? 1;
    };
    const by = f.periods.map(slip);
    if (by.every((k) => k === 1)) return f;
    const times = (v: number | null, k: number) => (v === null ? null : round(v * k));
    return {
      periods: f.periods.map((x, i) => ({ ...x, period: { ...x.period, ...Object.fromEntries(AMOUNTS.flatMap((a) => (x.period[a] === undefined ? [] : [[a, times(x.period[a]!, by[i])]]))) } })),
      segments: f.segments.map((s) => { const i = f.periods.findIndex((x) => x.period.end === s.end && x.days === s.days); return i < 0 ? s : { ...s, rev: times(s.rev, by[i]), pft: times(s.pft, by[i]) }; }),
    };
  });
}

/**
 * The quarters a company filed only inside a longer period. Coforge's September filing holds
 * April to September and nothing shorter, so the quarter is that less the June quarter.
 */
export function quartersWithin(files: ParsedFiling[]): ParsedFiling {
  const out: ParsedFiling = { periods: [], segments: [] };
  const quarterAt = (end: string) => [...files, out].flatMap((f) => f.periods).find((x) => isQuarter(x.days) && x.period.end === end)?.period;
  const segmentsAt = (end: string) => [...files, out].map((f) => f.segments.filter((s) => s.end === end && isQuarter(s.days))).find((l) => l.length > 0);
  const usual = middle(files.flatMap((f) => f.periods.filter((x) => isQuarter(x.days) && x.period.s).map((x) => x.period.s!)));
  const longer = files.flatMap((f) => f.periods.filter((x) => x.days >= 175 && x.days <= 370).map((x) => ({ ...x, f }))).sort((a, b) => a.period.end.localeCompare(b.period.end) || a.days - b.days);
  for (const { days, period, f } of longer) {
    const parts = Math.round(days / 91.3);
    if (Math.abs(days - parts * 91.3) > 6 || quarterAt(period.end)) continue;
    const ends = Array.from({ length: parts - 1 }, (_, i) => new Date(Date.parse(`${monthsBefore(period.end, 3 * (i + 1))}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10));
    const before = ends.map(quarterAt);
    if (before.some((b) => !b || b.s === null || b.p === null) || period.s === null || period.p === null) continue;
    const q = { end: period.end } as FiledPeriod;
    for (const k of AMOUNTS) {
      const known = before.map((b) => b![k] ?? (k === "x" ? 0 : null));
      if (period[k] === undefined || period[k] === null || known.some((v) => v === null)) continue;
      q[k] = round(known.reduce((left: number, v) => left - v!, period[k]!));
    }
    // A longer period restated after a sale or merger leaves a remainder that means nothing.
    if (!usual || q.s! < usual * 0.3 || q.s! > usual * 3) continue;
    out.periods.push({ days: 91, period: q });
    const own = f.segments.filter((s) => s.end === period.end && s.days === days), earlier = ends.map(segmentsAt);
    if (!own.length || earlier.some((e) => !e)) continue;
    const at = earlier.map((e) => matchNames(own.map((s) => segmentKey(s.name)), e!.map((s) => segmentKey(s.name))));
    own.forEach((s, i) => {
      const less = (k: "rev" | "pft") => { const known = earlier.map((e, j) => (at[j][i] === null ? null : e![at[j][i]!][k])); return s[k] === null || known.some((v) => v === null) ? null : round(known.reduce((left: number, v) => left - v!, s[k]!)); };
      const rev = less("rev");
      out.segments.push({ days: 91, end: period.end, name: s.name, rev: rev !== null && rev < 0 ? null : rev, pft: less("pft") });
    });
  }
  return out;
}

/** Puts one company's files together. Pass the newest filing first: where two disagree, it wins. */
export function assemble(filed: ParsedFiling[], basis: Filed["basis"], url?: string): Filed | null {
  const right = fixUnits(filed);
  const files = [...right, quartersWithin(right)];
  const pick = (fits: (days: number) => boolean) => {
    const by = new Map<string, FiledPeriod>();
    for (const f of files) for (const x of f.periods) if (fits(x.days) && !by.has(x.period.end)) by.set(x.period.end, x.period);
    return [...by.values()].sort((a, b) => a.end.localeCompare(b.end));
  };
  const years = pick(isYear), quarters = pick(isQuarter);
  if (!quarters.length && !years.length) return null;

  // Segments as the newest filing names them. A business renamed or merged since then has
  // no comparable history, so it is left out rather than guessed at.
  const now = files.find((f) => f.segments.length > 0);
  const spelt = new Map<string, number>();
  for (const f of files) for (const n of new Set(f.segments.map((s) => s.name))) spelt.set(n, (spelt.get(n) ?? 0) + 1);
  const names = now ? [...new Map(now.segments.map((s) => {
    // Companies misspell their own segments now and then; show the spelling used most.
    const best = [...spelt].filter(([n]) => alike(segmentKey(n), segmentKey(s.name))).sort((a, b) => b[1] - a[1])[0]?.[0] ?? s.name;
    return [segmentKey(best), best] as const;
  })).entries()] : [];
  const pickSegments = (fits: (days: number) => boolean, ends: string[]): SegmentPeriod[] => ends.flatMap((end) => {
    const from = files.find((f) => f.segments.some((s) => s.end === end && fits(s.days)));
    if (!from) return [];
    const here = from.segments.filter((s) => s.end === end && fits(s.days));
    const at = matchNames(names.map(([k]) => k), here.map((s) => segmentKey(s.name)));
    const row = { end, rev: at.map((i) => (i === null ? null : here[i].rev)), pft: at.map((i) => (i === null ? null : here[i].pft)) };
    return row.rev.some((v) => v !== null) || row.pft.some((v) => v !== null) ? [row] : [];
  });
  const segQuarters = pickSegments(isQuarter, quarters.map((q) => q.end));
  const segYears = pickSegments(isYear, years.map((y) => y.end));
  // A company that no longer reports segments must not show old ones as if they were current.
  const current = segQuarters.at(-1)?.end === quarters.at(-1)?.end;
  const many = names.length > 1 && current;
  return { basis, years, quarters, ...(many ? { seg: { names: names.map(([, n]) => n), years: segYears, quarters: segQuarters } } : {}), ...(url ? { url } : {}) };
}

let seed: Record<string, Filed> | null = null;
let filedJoined: { fresh: Record<string, Filed>; out: Record<string, Filed> } | null = null;
/**
 * Every company's filed results. Newer ones the job reads win over what ships with the code.
 * The same object comes back until something new is filed, because statements and the whole
 * market list are worked out again when it changes.
 */
export const getFiled = cache(async (): Promise<Record<string, Filed>> => {
  seed ??= (await import("./filed-results-seed.json")).default as unknown as Record<string, Filed>;
  const fresh = await loadSnapshot<Record<string, Filed>>("filed-results:v1", 3600).catch(() => null);
  if (!fresh) return seed;
  if (filedJoined?.fresh !== fresh) filedJoined = { fresh, out: { ...seed, ...fresh } };
  return filedJoined.out;
});

/** The filed quarter a year before the latest one. */
export function yearAgo(f: Filed): FiledPeriod | null {
  const last = f.quarters.at(-1);
  if (!last) return null;
  const want = `${Number(last.end.slice(0, 4)) - 1}${last.end.slice(4, 7)}`;
  return f.quarters.find((q) => q.end.startsWith(want)) ?? null;
}

type Reported = { currency?: string; quarters?: { end: string; sales: number; profit: number }[]; revenueGrowth?: number; earningsGrowth?: number };

/**
 * Puts the filed quarters in place of Yahoo's, with growth worked out from them. Left
 * alone when Yahoo already has a newer quarter than our last collection.
 */
export function withFiled<T extends Reported>(f: T, filed: Filed | undefined): T {
  const last = filed?.quarters.at(-1);
  if (!filed || !last || (f.currency && f.currency !== "INR")) return f;
  const theirs = f.quarters?.at(-1)?.end;
  if (theirs && theirs.slice(0, 7) > last.end.slice(0, 7)) return f;
  const quarters = filed.quarters.filter((q) => q.s !== null && q.p !== null).slice(-5).map((q) => ({ end: q.end, sales: q.s! * CRORE, profit: q.p! * CRORE }));
  if (quarters.length < 2) return f;
  const before = yearAgo(filed);
  // Growth from a loss or from nothing has no meaning, so it is left out, not guessed.
  const grew = (now: number | null, then: number | null | undefined) => (now !== null && then && then > 0 ? now / then - 1 : undefined);
  return {
    ...f,
    quarters,
    revenueGrowth: before ? grew(last.s, before.s) : f.revenueGrowth,
    earningsGrowth: before ? grew(last.p, before.p) : f.earningsGrowth,
  };
}
