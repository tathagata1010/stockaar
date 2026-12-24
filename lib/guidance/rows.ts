// How an NSE filing is stored, shared by the hourly job and scripts/backfill-filings.mts.
import type { NseFiling } from "./nse";

const ROUTINE = /schedule of|link of recording|audio recording|intimation of|copy of newspaper/i;

export function nseToRow(f: NseFiling) {
  return {
    source: "NSE" as const,
    source_id: f.sourceId,
    symbol: f.symbol,
    bse_scrip_code: null,
    company_name: f.companyName,
    category: f.category,
    headline: f.headline,
    filed_at: f.filedAt,
    pdf_url: f.pdfUrl,
    // Stash the announcement summary as initial text. PDF text extraction is a
    // phase-3 worker that will fill text_body for filings where the PDF would
    // yield richer guidance than the summary blurb.
    text_body: f.body,
    status: ROUTINE.test(f.body) ? ("skipped" as const) : ("pending" as const),
  };
}

const DAY = 86_400_000;
const RECHECK_FROM = 3;
const RECHECK_TO = 21;

/**
 * An older day to fetch again on this run, stepping through the past three weeks. The job
 * reads only the last two days, so after a longer outage those filings were never seen:
 * Groww's transcripts of July and October 2026 were lost that way. With a run every two
 * hours, each of these days is looked at again within two days.
 */
export function dayToRecheck(now: number): Date {
  const step = Math.floor(now / (2 * 3_600_000)) % (RECHECK_TO - RECHECK_FROM + 1);
  return new Date(now - (RECHECK_FROM + step) * DAY);
}
