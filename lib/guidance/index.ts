// Orchestration: pull recent NSE filings → upsert filings rows → run extractor →
// upsert guidance_signals. Idempotent on (source, source_id).

import { cache } from "react";
import { dayToRecheck, nseToRow } from "./rows";
import { createClient as createServiceClient, type SupabaseClient } from "@supabase/supabase-js";
import { fetchNseFilings, ddmmyyyy, isLikelyNoise, type NseFiling } from "./nse";
import { extractGuidance } from "./extract";
import { fetchPdfText, fetchTranscript, LETTER } from "./pdf";
import { readOutlook } from "./transcripts";
import { expectationsOf, readConcall } from "./concall";
import { getConcalls, saveConcall } from "@/lib/concalls";
import { readDocument } from "./document";
import { saveDocNote } from "@/lib/doc-notes";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";

export type IngestStats = {
  fetched: number;
  inserted: number;
  extracted: number;
  signals: number;
  failed: number;
  ms: number;
};

export type GuidanceFeedRow = {
  id: string;
  symbol: string;
  metric: string;
  direction: "up" | "down" | "flat" | "mixed";
  value_text: string | null;
  timeframe: string | null;
  quote: string;
  confidence: number;
  filed_at: string;
  filing: {
    company_name: string | null;
    category: string;
    headline: string | null;
    pdf_url: string | null;
  } | null;
};

function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createServiceClient(url, key, { auth: { persistSession: false } });
}

export async function ingestRecentFilings(opts: { days?: number; limit?: number; concurrency?: number } = {}): Promise<IngestStats> {
  const t0 = Date.now();
  const stats: IngestStats = { fetched: 0, inserted: 0, extracted: 0, signals: 0, failed: 0, ms: 0 };
  const admin = adminClient();
  if (!admin) {
    stats.ms = Date.now() - t0;
    return stats;
  }
  const days = Math.max(1, Math.min(30, opts.days ?? 2));
  const perRunLimit = Math.max(1, Math.min(300, opts.limit ?? 50));
  const concurrency = Math.max(1, Math.min(12, opts.concurrency ?? 6));
  const now = new Date();
  const from = new Date(now.getTime() - days * 86_400_000);

  const recheck = ddmmyyyy(dayToRecheck(now.getTime()));
  const filings = (await Promise.all([
    fetchNseFilings({ fromDate: ddmmyyyy(from), toDate: ddmmyyyy(now) }),
    fetchNseFilings({ fromDate: recheck, toDate: recheck }),
  ])).flat();
  stats.fetched = filings.length;

  // Upsert filings, returning rows that are newly pending (status='pending'
  // means we have not yet attempted extraction). on_conflict ignores duplicates.
  const rowsToUpsert = filings.map((f) => nseToRow(f));
  if (rowsToUpsert.length > 0) {
    const { error } = await admin
      .from("filings")
      .upsert(rowsToUpsert, { onConflict: "source,source_id", ignoreDuplicates: true });
    if (error) console.warn("[guidance] upsert filings error", error.message);
  }

  // Most filings only say when a meeting is. Reading them newest-first buried the
  // transcripts under thousands of notices, so transcripts are taken first by name.
  const recent = new Date(now.getTime() - 120 * 86_400_000).toISOString();
  const pendingRows = () => admin
    .from("filings")
    .select("id, symbol, company_name, headline, text_body, pdf_url, filed_at")
    .eq("status", "pending")
    .in("symbol", COVERED)
    .gte("filed_at", recent)
    .order("filed_at", { ascending: false });
  const calls = await pendingRows().ilike("text_body", "%transcript%").limit(Math.ceil(perRunLimit / 2));
  const others = await pendingRows().in("category", ["investor_presentation", "press_release"]).not("text_body", "ilike", "%transcript%").limit(perRunLimit - (calls.data?.length ?? 0));
  const pendErr = calls.error ?? others.error;
  if (pendErr) {
    console.warn("[guidance] pending fetch error", pendErr.message);
    stats.ms = Date.now() - t0;
    return stats;
  }
  const pending = [...(calls.data ?? []), ...(others.data ?? [])];

  // Process N filings in parallel. Each filing = 1 PDF fetch + 1 LLM call,
  // so concurrency=6 fits comfortably under the 60s maxDuration even with
  // ~5s/extract while staying polite to NVIDIA's free-tier rate limits.
  const queue = [...pending];
  // Stop starting new work before the platform cuts the job off mid-write.
  const deadline = t0 + 45_000;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (queue.length > 0 && Date.now() < deadline) {
        const row = queue.shift();
        if (!row) return;
        await processFiling(admin, row, stats);
      }
    }),
  );

  stats.ms = Date.now() - t0;
  return stats;
}

const COVERED = NSE_SYMBOLS.map((e) => e.symbol);

type PendingRow = {
  id: string;
  symbol: string | null;
  company_name: string | null;
  headline: string | null;
  text_body: string | null;
  pdf_url: string | null;
  filed_at: string;
};

async function processFiling(admin: SupabaseClient, row: PendingRow, stats: IngestStats): Promise<void> {
  const headline = row.headline ?? "";
  const blurb = row.text_body ?? "";
  const pdfUrl = row.pdf_url;

  if (isLikelyNoise(headline, blurb)) {
    await admin
      .from("filings")
      .update({ status: "skipped", extracted_at: new Date().toISOString() })
      .eq("id", row.id);
    return;
  }

  let body = blurb;
  let source = pdfUrl;
  if (pdfUrl && /transcript/i.test(blurb)) {
    // Often a one-page letter that links to the call on the company's own website.
    const call = await fetchTranscript(pdfUrl, row.filed_at);
    if (call && call.text.length > blurb.length) { body = call.text; source = call.url; }
  } else if (pdfUrl && blurb.length < 400) {
    const pdfText = await fetchPdfText(pdfUrl);
    if (pdfText && pdfText.length > blurb.length) body = pdfText;
  }

  // A call is summarised in full and compared with the one before; other long filings
  // only give their expectations; short ones use the original extractor.
  let signals: Awaited<ReturnType<typeof extractGuidance>>;
  if (body.length > LETTER && /transcript/i.test(blurb) && row.symbol && source) {
    const before = (await getConcalls())[row.symbol];
    const call = await readConcall({ company: row.company_name ?? row.symbol, text: body, kind: "call", at: row.filed_at, url: source, previous: before && before.at < row.filed_at ? expectationsOf(before) : [], previousAt: before && before.at < row.filed_at ? before.at : undefined });
    if (call?.headline.length) await saveConcall(row.symbol, call);
    signals = call ? expectationsOf(call).map((i) => ({ ...i, metric: i.metric as never, direction: i.direction as never, confidence: i.value_text ? 1 : 0.5 })) : null;
  } else {
    const company = row.company_name ?? row.symbol ?? "";
    // A press release or presentation also gets a plain summary for the stock page, read
    // once here so no visitor ever waits for a model.
    const kind = /presentation/i.test(`${headline} ${blurb}`) ? "Investor presentation" : /press release|media release/i.test(`${headline} ${blurb}`) ? "Press release" : null;
    const [found, note] = await Promise.all([
      body.length > 6000 ? readOutlook(company, body) : extractGuidance({ headline, body }),
      kind && pdfUrl && body.length >= 400 ? readDocument({ company, kind, text: body, at: row.filed_at, url: pdfUrl }).catch(() => null) : Promise.resolve(null),
    ]);
    signals = found;
    if (note) await saveDocNote(note).catch(() => {});
  }
  if (signals === null) {
    stats.failed++;
    await admin
      .from("filings")
      .update({ status: "failed", error: "extractor returned null" })
      .eq("id", row.id);
    return;
  }
  stats.extracted++;
  if (signals.length > 0 && row.symbol) {
    const insertRows = signals.map((s) => ({
      filing_id: row.id,
      symbol: row.symbol,
      metric: s.metric,
      direction: s.direction,
      value_text: s.value_text ?? null,
      timeframe: s.timeframe ?? null,
      quote: s.quote,
      confidence: s.confidence,
      filed_at: row.filed_at,
    }));
    const { error: insErr } = await admin.from("guidance_signals").insert(insertRows);
    if (insErr) console.warn("[guidance] insert signals error", insErr.message);
    else stats.signals += insertRows.length;
  }
  await admin
    .from("filings")
    .update({ status: signals.length === 0 ? "skipped" : "extracted", extracted_at: new Date().toISOString() })
    .eq("id", row.id);
}

/** Notices that a meeting will happen, or where its recording is. Nothing to read in them. */


// Read-side: latest signals for the global feed.
export async function getRecentGuidance({
  limit = 50,
  direction,
  symbol,
}: {
  limit?: number;
  direction?: "up" | "down" | "flat" | "mixed";
  symbol?: string;
} = {}): Promise<GuidanceFeedRow[]> {
  const admin = adminClient();
  if (!admin) return [];
  let q = admin
    .from("guidance_signals")
    .select(
      "id, symbol, metric, direction, value_text, timeframe, quote, confidence, filed_at, filing:filings(company_name, category, headline, pdf_url)",
    )
    .order("filed_at", { ascending: false })
    .limit(Math.max(1, Math.min(1000, limit)));
  if (direction) q = q.eq("direction", direction);
  if (symbol) q = q.eq("symbol", symbol);
  const { data, error } = await q;
  if (error) {
    console.warn("[guidance] feed read error", error.message);
    return [];
  }
  // Supabase returns the embedded relation as an array even for a single-row FK;
  // unwrap to first element.
  return (data ?? []).map((r) => {
    const filingRaw = (r as { filing: unknown }).filing;
    const filing = Array.isArray(filingRaw) ? filingRaw[0] : filingRaw;
    return { ...(r as Omit<GuidanceFeedRow, "filing">), filing: (filing as GuidanceFeedRow["filing"]) ?? null };
  });
}

export type FilingDocument = { title: string; url: string; at: string };
const DOCUMENTS: [RegExp, string][] = [
  [/transcript/i, "Call transcript"],
  [/recording/i, "Call recording"],
  [/investor presentation|presentation/i, "Investor presentation"],
  [/press release/i, "Press release"],
];

/** Transcripts, recordings, presentations and press releases for one company, newest first. */
export const getDocuments = cache(async (symbol: string, limit = 10): Promise<FilingDocument[]> => {
  const admin = adminClient();
  if (!admin) return [];
  const { data, error } = await admin.from("filings").select("headline, text_body, pdf_url, filed_at").eq("symbol", symbol).not("pdf_url", "is", null).order("filed_at", { ascending: false }).limit(80);
  if (error) {
    console.warn("[guidance] documents", error.message);
    return [];
  }
  const seen = new Set<string>();
  return (data ?? []).flatMap((f): FilingDocument[] => {
    const text = `${f.headline ?? ""} ${f.text_body ?? ""}`;
    const body = f.text_body ?? "";
    // "Schedule of meet" mentions a call but holds nothing to read.
    if (/schedule of|intimation of/i.test(body) || seen.has(f.pdf_url)) return [];
    const kind = DOCUMENTS.find(([re]) => re.test(re.source.startsWith("trans") || re.source.startsWith("rec") ? body : text))?.[1];
    if (!kind) return [];
    seen.add(f.pdf_url);
    const about = kind === "Press release" ? body.match(/titled\s+["“]+(.{8,90}?)["”]/i)?.[1] ?? body.match(/titled\s+["“]+(.{8,90})/i)?.[1] : null;
    return [{ title: about ? `${kind}: ${about}` : kind, url: f.pdf_url, at: f.filed_at }];
  }).slice(0, limit);
});

export type CallHeld = { at: string; transcript: boolean };

/** The newest earnings call filing, for a company whose call we have not summarised. */
export function callHeldOn(documents: FilingDocument[]): CallHeld | null {
  const newest = documents.filter((d) => /^Call (transcript|recording)/.test(d.title)).sort((a, b) => b.at.localeCompare(a.at))[0];
  return newest ? { at: newest.at, transcript: newest.title.startsWith("Call transcript") } : null;
}
