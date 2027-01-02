import { NextResponse } from "next/server";
import { createClient as createServiceClient, type SupabaseClient } from "@supabase/supabase-js";
import { getQuotes } from "@/lib/upstox";
import { get20dAvgVolume } from "@/lib/history-volume";
import { getStockNews, type NewsItem } from "@/lib/news";
import { fetchFilingsSince, groupFilingsBySymbol, type Filing } from "@/lib/filings";
import { evaluateFiling } from "@/lib/alerts/filing-summary";
import { isMarketOpen } from "@/lib/constants";
import { sendEmail, isEmailConfigured } from "@/lib/email";
import { smartAlertEmailHtml, smartAlertEmailSubject } from "@/lib/email/templates/smart-alert";
import { scoreHeadlines, urlHash, type MaterialityScore } from "@/lib/alerts/materiality";
import { generateBrief } from "@/lib/alerts/brief";
import { isNight } from "@/lib/alerts/hours";
import { pausesNow, sideOf, type Side } from "@/lib/alerts/pause";
import { evaluate, type EvalFired } from "@/lib/alerts/evaluate";
import { TriggersSchema, type Triggers, type TriggerKind } from "@/lib/alerts/schema";
import { isNvidiaConfigured } from "@/lib/nvidia";
import { isJob } from "@/lib/auth/job-key";
import { pushToPerson } from "@/lib/push/send";
import { alertNote } from "@/lib/push/words";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// How far back each run reads news and filings. Longer than any night, so what came after the last run,
// or while NSE gave no answer, is found by the next one. What was told already is known by its hash.
const FRESH_WINDOW_MS = 24 * 60 * 60 * 1000;
// Nothing new is begun or sent after this, which leaves an email its 20 seconds before the minute is up.
const STOP_AFTER_MS = 35_000;
const COMPANIES_AT_ONCE = 4;
const NEWS_MATERIALITY_THRESHOLD = 7;
const FILING_MATERIALITY_THRESHOLD = 7;

type AlertRow = {
  id: string;
  user_id: string;
  symbol: string;
  exchange: "NSE" | "BSE";
  label: string | null;
  triggers: unknown;
  last_notified_at: string | null;
  created_at: string;
};

type ParsedAlert = AlertRow & { parsedTriggers: Triggers };
type Snapshot = { price: number; changePct: number; volume?: number; avg20dVolume?: number };
/** `pushed`: how many phones and computers took the notification. */
type Triggered = { alertId: string; kinds: TriggerKind[]; emailed: boolean; pushed: number };

export async function GET(req: Request) {
  if (!isJob(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (isNight()) return NextResponse.json({ ok: true, night: true, checked: 0, triggered: 0 });
  const began = Date.now(), late = () => Date.now() - began > STOP_AFTER_MS;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "supabase service env missing" }, { status: 500 });
  }
  const admin = createServiceClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: alertsRaw, error } = await admin
    .from("alerts")
    .select("id, user_id, symbol, exchange, label, triggers, last_notified_at, created_at")
    .eq("status", "active")
    .limit(1000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const marketOpen = isMarketOpen();
  const alerts: ParsedAlert[] = [];
  for (const a of (alertsRaw ?? []) as AlertRow[]) {
    const parsed = TriggersSchema.safeParse(a.triggers);
    if (!parsed.success) {
      console.warn("[cron:smart-alerts] skip invalid triggers", a.id, parsed.error.issues[0]?.message);
      continue;
    }
    // Prices stand still while the market is closed, so then only news and filings are looked at.
    if (!marketOpen && !parsed.data.news && !parsed.data.filing) continue;
    alerts.push({ ...a, parsedTriggers: parsed.data });
  }
  if (alerts.length === 0) return NextResponse.json({ ok: true, checked: 0, triggered: 0 });

  const llmAvailable = isNvidiaConfigured();
  const pauses = await pausesNow(admin, alerts);

  // Bucket alerts by symbol so we share the per-symbol fetches.
  const buckets = new Map<string, { exchange: "NSE" | "BSE"; alerts: ParsedAlert[] }>();
  for (const a of alerts) {
    const k = `${a.exchange}:${a.symbol}`;
    const b = buckets.get(k);
    if (b) b.alerts.push(a);
    else buckets.set(k, { exchange: a.exchange, alerts: [a] });
  }

  // Bulk-fetch quotes for every symbol in one call.
  const quoteItems = Array.from(buckets.entries()).map(([k, v]) => ({ symbol: k.split(":")[1], exchange: v.exchange }));
  const quotes = await getQuotes(quoteItems).catch(() => []);
  const quoteMap = new Map(quotes.map((q) => [`${q.exchange}:${q.symbol}`, q]));

  // Fetch NSE's filings once for the whole run — only if some alert needs them.
  const needsFilingGlobal = alerts.some((a) => a.parsedTriggers.filing);
  const filingsBySymbolMap = needsFilingGlobal
    ? groupFilingsBySymbol(await fetchFilingsSince(began - FRESH_WINDOW_MS).catch(() => []))
    : new Map<string, Filing[]>();

  const triggered: Triggered[] = [];

  async function checkBucket(bucketKey: string, bucket: { alerts: ParsedAlert[] }) {
    const quote = quoteMap.get(bucketKey);
    if (!quote) return;

    const needsVolume = marketOpen && bucket.alerts.some((a) => a.parsedTriggers.volume);
    const needsNews = bucket.alerts.some((a) => a.parsedTriggers.news);

    let avg20dVolume: number | undefined;
    if (needsVolume) {
      const v = await get20dAvgVolume(quote.symbol, quote.exchange).catch(() => null);
      avg20dVolume = v ?? undefined;
    }

    let freshNews: NewsItem[] = [];
    let materialityByUrl: Map<string, MaterialityScore> = new Map();
    if (needsNews) {
      const news = await getStockNews(quote.symbol, quote.exchange, 12).catch(() => [] as NewsItem[]);
      const cutoff = began - FRESH_WINDOW_MS;
      freshNews = news.filter((n) => n.publishedAt >= cutoff);
      if (freshNews.length > 0) {
        materialityByUrl = await scoreHeadlines(quote.symbol, freshNews).catch(() => new Map());
        // Only keep news that cleared the materiality bar — evaluate() also checks
        // but pre-filtering here keeps the array small for the LLM brief prompt.
        freshNews = freshNews.filter((n) => (materialityByUrl.get(n.url)?.score ?? 0) >= NEWS_MATERIALITY_THRESHOLD);
      }
    }

    const needsFiling = bucket.alerts.some((a) => a.parsedTriggers.filing);
    let freshFilings: Filing[] = [];
    if (needsFiling) {
      const raw = filingsBySymbolMap.get(quote.symbol) ?? [];
      // Cap the LLM fan-out per symbol per run — a flood of filings in one day is rare.
      const evaluated: (Filing | null)[] = await Promise.all(
        raw.slice(0, 8).map(async (f): Promise<Filing | null> => {
          const evalRes = await evaluateFiling(f).catch(() => null);
          return evalRes ? { ...f, summary: evalRes.summary, materiality: evalRes.score } : null;
        }),
      );
      // Only keep filings that cleared the materiality bar — evaluate() also
      // checks but pre-filtering here keeps noise out of the brief prompt too.
      freshFilings = evaluated.filter(
        (f): f is Filing => !!f && (f.materiality ?? 0) >= FILING_MATERIALITY_THRESHOLD,
      );
    }

    const snapshot = {
      price: quote.lastPrice,
      changePct: quote.changePct,
      volume: quote.volume,
      avg20dVolume,
    };

    for (const a of bucket.alerts) {
      const pause = pauses.get(a.id);
      // Not known: the next run asks again, rather than tell somebody twice.
      if (pause === null) continue;
      await processAlert({
        admin,
        alert: a,
        pause: pause ?? new Set(),
        // Somebody with two alerts on one company is still one person, to be told once.
        sameReader: alerts.filter((b) => b.user_id === a.user_id && b.symbol === a.symbol).map((b) => b.id),
        late,
        snapshot,
        freshNews,
        materialityByUrl,
        freshFilings,
        marketOpen,
        llmAvailable,
        triggered,
      });
    }
  }

  // A few companies side by side, and one company's alerts strictly one after the other, so that the
  // second sees what the first has told. In a new order each run: if time runs out, it is not always
  // the same companies that wait.
  const waiting = [...new Set(alerts.map((a) => a.symbol))].map((symbol) => ({ symbol, turn: Math.random() })).sort((a, b) => a.turn - b.turn);
  await Promise.all(Array.from({ length: COMPANIES_AT_ONCE }, async () => {
    while (waiting.length > 0 && !late()) {
      const { symbol } = waiting.pop()!;
      try {
        for (const key of [`NSE:${symbol}`, `BSE:${symbol}`]) { const bucket = buckets.get(key); if (bucket) await checkBucket(key, bucket); }
      } catch (e) { console.error("[cron:smart-alerts]", symbol, e); }
    }
  }));
  if (waiting.length > 0) console.warn(`[cron:smart-alerts] out of time, ${waiting.length} companies wait for the next run`);

  return NextResponse.json({
    ok: true,
    marketOpen,
    checked: alerts.length,
    triggered: triggered.length,
    emailed: triggered.filter((t) => t.emailed).length,
    pushed: triggered.reduce((n, t) => n + t.pushed, 0),
    ...(waiting.length > 0 && { waiting: waiting.length }),
  });
}

async function processAlert(args: {
  admin: SupabaseClient;
  alert: ParsedAlert;
  /** What of this alert is quiet, since it told something like it in the last six hours. */
  pause: Set<Side>;
  /** This alert and the same person's others on the same company. */
  sameReader: string[];
  late: () => boolean;
  snapshot: Snapshot;
  freshNews: NewsItem[];
  materialityByUrl: Map<string, MaterialityScore>;
  freshFilings: Filing[];
  marketOpen: boolean;
  llmAvailable: boolean;
  triggered: Triggered[];
}) {
  const { admin, alert, pause, sameReader, late, snapshot, freshNews, materialityByUrl, marketOpen, llmAvailable, triggered } = args;

  // Outside market hours: only news and filing triggers run.
  const effectiveTriggers: Triggers = { ...alert.parsedTriggers };
  if (!marketOpen) {
    delete effectiveTriggers.price;
    delete effectiveTriggers.move;
    delete effectiveTriggers.volume;
  }
  if (Object.keys(effectiveTriggers).length === 0) return;

  // What was filed before they asked is not something that just happened.
  const asked = Date.parse(alert.created_at);
  const freshFilings = args.freshFilings.filter((f) => Date.parse(f.filedAt) >= asked);
  const quiet = (kind: TriggerKind) => pause.has(sideOf(kind));

  // A filing that comes during its pause waits for the end: results often follow an afternoon of news.
  // News is let go, since ten papers write the same and the first has been told.
  const fired = evaluate(effectiveTriggers, snapshot, freshNews, materialityByUrl, freshFilings).filter((f) => f.kind !== "filing" || !quiet(f.kind));
  if (fired.length === 0) return;

  const firedAfterDedup = await notToldYet(admin, alert, sameReader, snapshot, fired);
  if (firedAfterDedup.length === 0) return;

  const toTell = firedAfterDedup.filter((f) => !quiet(f.kind));
  const firedKinds = Array.from(new Set(toTell.map((f) => f.kind)));
  const primaryNews = toTell.find((f) => f.kind === "news")?.news;
  // Several can come at once, after a night or a pause. The one that matters most speaks for them, and the email lists all.
  const filings = toTell.flatMap((f) => f.filing ?? []).sort((a, b) => (b.materiality ?? 0) - (a.materiality ?? 0));
  const primaryFiling = filings.at(0);

  // All of it in its pause: only noted.
  if (toTell.length === 0) {
    await admin.from("alert_notifications").insert(asRows(alert, firedAfterDedup, snapshot));
    triggered.push({ alertId: alert.id, kinds: Array.from(new Set(firedAfterDedup.map((f) => f.kind))), emailed: false, pushed: 0 });
    return;
  }

  const brief = await generateBrief({
    symbol: alert.symbol,
    exchange: alert.exchange,
    triggerKinds: firedKinds,
    snapshot,
    news: primaryNews,
    filing: primaryFiling,
  });

  // Too close to the end to send it and also write that down. The next run does both.
  if (late()) return;
  // Written down before it is sent. If this run is cut off, or Vercel starts the same one twice, somebody
  // may miss a message but nobody gets one twice: the database takes each news item or filing once per alert.
  // What is in its pause is noted along with it, and stays marked as not sent.
  const { data: noted, error } = await admin.from("alert_notifications").insert(asRows(alert, firedAfterDedup, snapshot)).select("id, kind");
  if (error) {
    if (error.code !== "23505") console.error("[cron:smart-alerts] not sent, could not be noted", error.code, error.message);
    return;
  }

  const mail = async () => {
    const { data: userRes } = await admin.auth.admin.getUserById(alert.user_id);
    const email = userRes?.user?.email;
    if (!email || !isEmailConfigured()) return false;
    const emailArgs = {
      symbol: alert.symbol,
      exchange: alert.exchange,
      label: alert.label,
      firedKinds,
      triggers: alert.parsedTriggers,
      snapshot,
      brief,
      news: primaryNews,
      filings,
      llmAvailable,
    };
    const sendRes = await sendEmail({
      to: email,
      subject: smartAlertEmailSubject(emailArgs),
      html: smartAlertEmailHtml(emailArgs),
    });
    return sendRes.ok;
  };
  // Side by side, and neither waits for or depends on the other.
  const [emailed, pushed] = await Promise.all([
    mail().catch((e) => { console.error("[cron:smart-alerts] email", e); return false; }),
    pushToPerson(admin, alert.user_id, alertNote({ id: alert.id, symbol: alert.symbol, kinds: firedKinds, triggers: alert.parsedTriggers, snapshot, news: primaryNews, filing: primaryFiling, filings: filings.length })),
  ]);
  // Told one way is told: sending again every quarter of an hour because the other failed would be worse.
  const told = emailed || pushed > 0;

  if (told) {
    const now = new Date().toISOString();
    const done = await Promise.all([
      admin.from("alert_notifications").update({ suppressed: false, brief, sent_at: now }).in("id", noted.filter((n) => !quiet(n.kind)).map((n) => n.id)),
      admin.from("alerts").update({ last_notified_at: now }).eq("id", alert.id),
    ]);
    for (const { error } of done) if (error) console.error("[cron:smart-alerts] sent, not marked as sent", error.code);
  }

  triggered.push({ alertId: alert.id, kinds: firedKinds, emailed, pushed });
}

/** Drops the news and filings this person has heard of already, through this alert or another of theirs on the same company. */
async function notToldYet(admin: SupabaseClient, alert: ParsedAlert, sameReader: string[], snapshot: Snapshot, fired: EvalFired[]): Promise<EvalFired[]> {
  const hashes = fired.map(contentHash).filter((h): h is string => !!h);
  if (hashes.length === 0) return fired;
  const { data, error } = await admin.from("alert_notifications").select("alert_id, kind, news_url_hash, suppressed").in("alert_id", sameReader).in("news_url_hash", hashes);
  if (error) {
    // Not knowing, leave them for the next run rather than tell somebody twice.
    console.error("[cron:smart-alerts] what was told", error.code);
    return fired.filter((f) => !contentHash(f));
  }
  const own = new Set(data.filter((p) => p.alert_id === alert.id).map((p) => p.news_url_hash as string));
  // News the other alert let go in its pause was not told. A filing is only ever noted to be sent, perhaps at this very moment.
  const elsewhere = new Set(data.filter((p) => p.alert_id !== alert.id && (p.kind === "filing" || !p.suppressed)).map((p) => p.news_url_hash as string));
  const heard = fired.filter((f) => { const h = contentHash(f); return h && !own.has(h) && elsewhere.has(h); });
  // Noted here as well, so that it stays told when the other alert is paused or deleted.
  if (heard.length > 0) await admin.from("alert_notifications").insert(asRows(alert, heard, snapshot));
  return fired.filter((f) => { const h = contentHash(f); return !h || (!own.has(h) && !elsewhere.has(h)); });
}

/** As the log keeps them. They start as not sent. */
const asRows = (alert: ParsedAlert, fired: EvalFired[], snapshot: Snapshot) => fired.map((f) => ({
  alert_id: alert.id, kind: f.kind, suppressed: true, payload: buildPayload(f, snapshot, alert.parsedTriggers), news_url_hash: contentHash(f),
}));

function buildPayload(f: EvalFired, snapshot: Snapshot, triggers: Triggers) {
  if (f.kind === "price" && triggers.price) {
    return { current: snapshot.price, target: triggers.price.target, condition: triggers.price.condition };
  }
  if (f.kind === "move" && triggers.move) {
    return { current: snapshot.price, changePct: snapshot.changePct, threshold: triggers.move.pctAbs };
  }
  if (f.kind === "volume" && triggers.volume) {
    return {
      volume: snapshot.volume,
      avg20d: snapshot.avg20dVolume,
      multiple: snapshot.avg20dVolume && snapshot.volume ? snapshot.volume / snapshot.avg20dVolume : null,
    };
  }
  if (f.kind === "news" && f.news) {
    return {
      url: f.news.url,
      title: f.news.title,
      publisher: f.news.publisher,
      publishedAt: f.news.publishedAt,
      materiality: f.materiality ?? null,
    };
  }
  if (f.kind === "filing" && f.filing) {
    return {
      id: f.filing.id,
      symbol: f.filing.symbol,
      subject: f.filing.subject,
      summary: f.filing.summary ?? null,
      pdfUrl: f.filing.pdfUrl,
      filedAt: f.filing.filedAt,
      materiality: f.materiality ?? null,
    };
  }
  return {};
}

// Content-hash for dedup — same column (news_url_hash) is reused generically
// for any content-addressable trigger kind (news URL, filing id, …).
function contentHash(f: EvalFired): string | null {
  if (f.kind === "news" && f.news) return urlHash(f.news.url);
  if (f.kind === "filing" && f.filing) return urlHash(f.filing.id);
  return null;
}
