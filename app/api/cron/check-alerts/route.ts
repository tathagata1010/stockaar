import { NextResponse } from "next/server";
import { createClient as createServiceClient, type SupabaseClient } from "@supabase/supabase-js";
import { getQuotes } from "@/lib/upstox";
import { get20dAvgVolume } from "@/lib/history-volume";
import { getStockNews, type NewsItem } from "@/lib/news";
import { fetchTodayFilings, groupFilingsBySymbol, type Filing } from "@/lib/filings";
import { evaluateFiling } from "@/lib/alerts/filing-summary";
import { isMarketOpen } from "@/lib/constants";
import { sendEmail, isEmailConfigured } from "@/lib/email";
import { smartAlertEmailHtml, smartAlertEmailSubject } from "@/lib/email/templates/smart-alert";
import { scoreHeadlines, urlHash, type MaterialityScore } from "@/lib/alerts/materiality";
import { generateBrief } from "@/lib/alerts/brief";
import { evaluate, type EvalFired } from "@/lib/alerts/evaluate";
import { TriggersSchema, type Triggers, type TriggerKind } from "@/lib/alerts/schema";
import { isNvidiaConfigured } from "@/lib/nvidia";
import { isJob } from "@/lib/auth/job-key";
import { pushToPerson } from "@/lib/push/send";
import { alertNote } from "@/lib/push/words";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6h per alert
const FRESH_NEWS_WINDOW_MS = 24 * 60 * 60 * 1000;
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
};

type ParsedAlert = AlertRow & { parsedTriggers: Triggers };
/** `pushed`: how many phones and computers took the notification. */
type Triggered = { alertId: string; kinds: TriggerKind[]; emailed: boolean; pushed: number };

export async function GET(req: Request) {
  if (!isJob(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "supabase service env missing" }, { status: 500 });
  }
  const admin = createServiceClient(url, serviceKey, { auth: { persistSession: false } });

  const { data: alertsRaw, error } = await admin
    .from("alerts")
    .select("id, user_id, symbol, exchange, label, triggers, last_notified_at")
    .eq("status", "active")
    .limit(1000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const alerts: ParsedAlert[] = [];
  for (const a of (alertsRaw ?? []) as AlertRow[]) {
    const parsed = TriggersSchema.safeParse(a.triggers);
    if (!parsed.success) {
      console.warn("[cron:smart-alerts] skip invalid triggers", a.id, parsed.error.issues[0]?.message);
      continue;
    }
    alerts.push({ ...a, parsedTriggers: parsed.data });
  }
  if (alerts.length === 0) return NextResponse.json({ ok: true, checked: 0, triggered: 0 });

  const marketOpen = isMarketOpen();
  const llmAvailable = isNvidiaConfigured();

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

  // Fetch today's NSE filings once for the whole run — only if some alert needs them.
  const needsFilingGlobal = alerts.some((a) => a.parsedTriggers.filing);
  const filingsBySymbolMap = needsFilingGlobal
    ? groupFilingsBySymbol(await fetchTodayFilings().catch(() => []))
    : new Map<string, Filing[]>();

  const triggered: Triggered[] = [];

  for (const [bucketKey, bucket] of buckets) {
    const quote = quoteMap.get(bucketKey);
    if (!quote) continue;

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
      const cutoff = Date.now() - FRESH_NEWS_WINDOW_MS;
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
      // Cap the LLM fan-out per symbol per run — a flood of same-day filings is rare.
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
      await processAlert({
        admin,
        alert: a,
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

  return NextResponse.json({
    ok: true,
    marketOpen,
    checked: alerts.length,
    triggered: triggered.length,
    emailed: triggered.filter((t) => t.emailed).length,
    pushed: triggered.reduce((n, t) => n + t.pushed, 0),
  });
}

async function processAlert(args: {
  admin: SupabaseClient;
  alert: ParsedAlert;
  snapshot: { price: number; changePct: number; volume?: number; avg20dVolume?: number };
  freshNews: NewsItem[];
  materialityByUrl: Map<string, MaterialityScore>;
  freshFilings: Filing[];
  marketOpen: boolean;
  llmAvailable: boolean;
  triggered: Triggered[];
}) {
  const { admin, alert, snapshot, freshNews, materialityByUrl, freshFilings, marketOpen, llmAvailable, triggered } = args;

  // Outside market hours: only news triggers run.
  const effectiveTriggers: Triggers = { ...alert.parsedTriggers };
  if (!marketOpen) {
    delete effectiveTriggers.price;
    delete effectiveTriggers.move;
    delete effectiveTriggers.volume;
  }
  if (Object.keys(effectiveTriggers).length === 0) return;

  const fired = evaluate(effectiveTriggers, snapshot, freshNews, materialityByUrl, freshFilings);
  if (fired.length === 0) return;

  // Content dedup — drop fired news/filing entries we've already sent for this alert.
  const hashesToCheck = fired.map(contentHash).filter((h): h is string => !!h);
  let firedAfterDedup: EvalFired[] = fired;
  if (hashesToCheck.length > 0) {
    const { data: priorNotifs } = await admin
      .from("alert_notifications")
      .select("news_url_hash")
      .eq("alert_id", alert.id)
      .in("news_url_hash", hashesToCheck);
    const seen = new Set((priorNotifs ?? []).map((p) => p.news_url_hash as string));
    firedAfterDedup = fired.filter((f) => {
      const h = contentHash(f);
      return !h || !seen.has(h);
    });
  }
  if (firedAfterDedup.length === 0) return;

  const firedKinds = Array.from(new Set(firedAfterDedup.map((f) => f.kind)));
  const primaryNews = firedAfterDedup.find((f) => f.kind === "news")?.news;
  const primaryFiling = firedAfterDedup.find((f) => f.kind === "filing")?.filing;

  // 6h cooldown per alert: log the suppressed firings so the user sees them in the activity log.
  const lastNotifiedMs = alert.last_notified_at ? Date.parse(alert.last_notified_at) : 0;
  const inCooldown = lastNotifiedMs > 0 && Date.now() - lastNotifiedMs < COOLDOWN_MS;
  if (inCooldown) {
    await admin.from("alert_notifications").insert(
      firedAfterDedup.map((f) => ({
        alert_id: alert.id,
        kind: f.kind,
        suppressed: true,
        payload: buildPayload(f, snapshot, alert.parsedTriggers),
        news_url_hash: contentHash(f),
      })),
    );
    triggered.push({ alertId: alert.id, kinds: firedKinds, emailed: false, pushed: 0 });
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
      filing: primaryFiling,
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
    pushToPerson(admin, alert.user_id, alertNote({ id: alert.id, symbol: alert.symbol, kinds: firedKinds, triggers: alert.parsedTriggers, snapshot, news: primaryNews, filing: primaryFiling })),
  ]);
  // Told one way is told: sending again every quarter of an hour because the other failed would be worse.
  const told = emailed || pushed > 0;

  await admin.from("alert_notifications").insert(
    firedAfterDedup.map((f) => ({
      alert_id: alert.id,
      kind: f.kind,
      brief: told ? brief : null,
      payload: buildPayload(f, snapshot, alert.parsedTriggers),
      news_url_hash: contentHash(f),
      suppressed: !told,
    })),
  );

  if (told) {
    await admin
      .from("alerts")
      .update({ last_notified_at: new Date().toISOString() })
      .eq("id", alert.id);
  }

  triggered.push({ alertId: alert.id, kinds: firedKinds, emailed, pushed });
}

function buildPayload(f: EvalFired, snapshot: { price: number; changePct: number; volume?: number; avg20dVolume?: number }, triggers: Triggers) {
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
