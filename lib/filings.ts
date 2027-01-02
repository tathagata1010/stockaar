// NSE corporate announcements — broad feed for the "filing" Smart Alert trigger.
//
// Unlike lib/guidance/nse.ts (which narrows to 4 concall-adjacent categories for
// the Guidance Tracker), this keeps every material announcement — board outcomes,
// results, orders won, QIPs, buybacks, litigation, KMP changes — minus obvious
// administrative noise. Reuses the same cookie-warmup as lib/shareholding.ts.

import { redis } from "./redis";
import { getNseCookie } from "./shareholding";
import { NSE_SITE } from "./nse-site";

export type Filing = {
  id: string; // NSE seq_id — stable per announcement
  symbol: string;
  companyName: string;
  subject: string; // raw NSE `desc` field — short category label
  body: string; // raw NSE `attchmntText` field — descriptive sentence, main summarization input
  pdfUrl: string | null;
  filedAt: string; // ISO
  summary?: string; // populated downstream by lib/alerts/filing-summary.ts
  materiality?: number; // 0-10, populated downstream by lib/alerts/filing-summary.ts
};

const NSE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const NSE_HEADERS: Record<string, string> = {
  "User-Agent": NSE_UA,
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  Referer: `${NSE_SITE}/companies-listing/corporate-filings-announcements`,
};

const LIST_CACHE_TTL_SEC = 180; // cron polls every few minutes anyway
const LIST_CACHE_KEY = "filings:nse:today:v1";

// Routine disclosures with no economic content — never worth an alert.
const NOISE_RE =
  /\b(schedule of|intimation of board meeting|loss of share certificate|duplicate share certificate|newspaper publication|record date intimation|compliance certificate|certificate under regulation|regulation\s*74|nomination|postal ballot notice)\b/i;

type NseRow = {
  an_dt?: string;
  sort_date?: string;
  attchmntFile?: string;
  attchmntText?: string;
  desc?: string;
  seq_id?: string;
  sm_name?: string;
  symbol?: string;
};

function parseNseSortDate(s: string | undefined): string | null {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const d = new Date(`${s.replace(" ", "T")}+05:30`);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function ddmmyyyy(d: Date): string {
  const day = String(d.getUTCDate()).padStart(2, "0");
  const mon = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${day}-${mon}-${d.getUTCFullYear()}`;
}

/** Every material NSE corporate announcement filed today (IST). */
export async function fetchTodayFilings(): Promise<Filing[]> {
  const cached = await redis.get<Filing[]>(LIST_CACHE_KEY).catch(() => null);
  if (cached) return cached;

  const cookie = await getNseCookie();
  if (!cookie) return [];

  const today = ddmmyyyy(new Date());
  const url = `${NSE_SITE}/api/corporate-announcements?index=equities&from_date=${today}&to_date=${today}`;

  let rows: NseRow[] = [];
  try {
    const res = await fetch(url, { headers: { ...NSE_HEADERS, Cookie: cookie }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      console.warn(`[filings] ${res.status}`);
      return [];
    }
    const json = (await res.json()) as NseRow[] | { data?: NseRow[] };
    rows = Array.isArray(json) ? json : json.data ?? [];
  } catch (e) {
    console.warn("[filings] fetch error", e);
    return [];
  }

  const out: Filing[] = [];
  for (const r of rows) {
    const subject = (r.desc ?? "").trim();
    const body = (r.attchmntText ?? "").trim();
    const seq = String(r.seq_id ?? "").trim();
    const sym = (r.symbol ?? "").trim();
    const filedAt = parseNseSortDate(r.sort_date || r.an_dt);
    if (!subject || !seq || !sym || !filedAt) continue;
    if (NOISE_RE.test(subject) || NOISE_RE.test(body)) continue;
    out.push({
      id: seq,
      symbol: sym,
      companyName: (r.sm_name ?? "").trim(),
      subject,
      body,
      pdfUrl: (r.attchmntFile ?? "").trim() || null,
      filedAt,
    });
  }

  await redis.set(LIST_CACHE_KEY, out, { ex: LIST_CACHE_TTL_SEC }).catch(() => {});
  return out;
}

export function groupFilingsBySymbol(filings: Filing[]): Map<string, Filing[]> {
  const map = new Map<string, Filing[]>();
  for (const f of filings) {
    const arr = map.get(f.symbol);
    if (arr) arr.push(f);
    else map.set(f.symbol, [f]);
  }
  return map;
}
