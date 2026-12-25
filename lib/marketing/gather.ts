// Reads the app's own data (the shared market snapshot, scan results, earnings
// calls) into MarketingInputs. Works with Redis down: the snapshot store falls back
// to disk, and a script may ask for a fresh build when nothing is cached.
import { getConcalls } from "@/lib/concalls";
import { getFundamentals } from "@/lib/fundamentals";
import type { Concall } from "@/lib/guidance/concall";
import { getAllIndices, INDICES } from "@/lib/market";
import { getRedditBuzz } from "@/lib/reddit-buzz";
import { PRICE_RULES } from "@/lib/price-rules";
import { getScanData } from "@/lib/scan-data";
import { SCANS } from "@/lib/scans";
import { warmTechnicals } from "@/lib/technical-universe";
import { getQuotes } from "@/lib/upstox";
import { warmUniverse, type UniverseRow } from "@/lib/universe";
import { summariseWeek } from "@/lib/week";
import { yahooFetch } from "@/lib/yahoo/client";
import { figures } from "./explain";
import type { CallSummary, MarketingInputs, Mover, OutlookChange, RecordFacts, ScanSummary, StockFacts } from "./inputs";
import { istDate } from "./text";

/** Companies smaller than this make lists nobody could act on. Same bar as the weekly page. */
const SIZABLE = 5_000e7;
/** A stock of the day should be a company people have heard of. */
const KNOWN = 10_000e7;
const CALL_WINDOW_MS = 14 * 86_400_000;

type GatherOptions = {
  /** Build the market snapshot if none is cached. Scripts can wait minutes; pages cannot. */
  warm?: boolean;
  /** Fetch today's quotes for every company rather than trusting the cached universe. */
  freshQuotes?: boolean;
  log?: (msg: string) => void;
};

/** The last two sessions the Nifty traded, newest first. */
export async function sessionDates(): Promise<string[]> {
  const chart = async (query: string): Promise<NiftyChart | null> => {
    const res = await yahooFetch(`https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?${query}`, { withAuth: false }).catch(() => null);
    return res?.ok ? ((await res.json().catch(() => null))?.chart?.result?.[0] ?? null) : null;
  };
  return tradedDays(await Promise.all([chart("interval=1d&range=10d"), chart("interval=1h&range=10d")])).slice(0, 2);
}

/**
 * The indices with the day's move as Yahoo's quote feed states it; those it says nothing about are
 * left out. A move worked out from the chart's "previous close" is wrong whenever Yahoo's daily
 * history misses a day: on 23 December 2026 it made the Nifty fall 0.79% on a day it rose 0.24%.
 */
export async function confirmedMoves<T extends { yahooSymbol: string; changePct: number }>(indices: T[]): Promise<T[]> {
  if (!indices.length) return [];
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(indices.map((i) => i.yahooSymbol).join(","))}`).catch(() => null);
  const rows = res?.ok ? (await res.json().catch(() => null))?.quoteResponse?.result : null;
  return withMoves(indices, Array.isArray(rows) ? rows : []);
}

export function withMoves<T extends { yahooSymbol: string; changePct: number }>(indices: T[], rows: { symbol?: unknown; regularMarketChangePercent?: unknown }[]): T[] {
  const moves = new Map(rows.map((r) => [r.symbol, r.regularMarketChangePercent]));
  return indices.flatMap((i) => {
    const pct = moves.get(i.yahooSymbol);
    return typeof pct === "number" && Number.isFinite(pct) ? [{ ...i, changePct: pct }] : [];
  });
}

/** Which of these companies split their shares (or issued a bonus) in the last five sessions. */
export async function recentlySplit(symbols: string[]): Promise<Set<string>> {
  const hits = await Promise.all(symbols.map(async (s) => {
    const res = await yahooFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}.NS?interval=1d&range=5d&events=split`, { withAuth: false }).catch(() => null);
    const splits = res?.ok ? (await res.json().catch(() => null))?.chart?.result?.[0]?.events?.splits : null;
    return splits && Object.keys(splits).length ? s : null;
  }));
  return new Set(hits.filter((s): s is string => s !== null));
}

export type NiftyChart = { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } };

/**
 * Days with at least one price in any of the charts, newest first. Yahoo's daily chart sometimes
 * leaves the day before blank for hours (22 December 2026) and leaves real holidays blank in the
 * same way (15 January 2026); only the hourly chart tells them apart, with prices or without.
 */
export function tradedDays(charts: (NiftyChart | null)[]): string[] {
  const days = charts.flatMap((c) => (c?.timestamp ?? []).flatMap((t, i) => (typeof c?.indicators?.quote?.[0]?.close?.[i] === "number" ? [istDate(t * 1000)] : [])));
  return [...new Set(days)].sort().reverse();
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const finite = (n: number | null | undefined): n is number => typeof n === "number" && Number.isFinite(n);
const recordOf = (r: RecordFacts | null | undefined): RecordFacts | null => (r ? { beat: r.beat, median: r.median, n: r.n, low: r.low, high: r.high } : null);

function firstSentence(text: string | undefined): string | null {
  if (!text) return null;
  const s = text.replace(/\s+/g, " ").trim().split(/(?<=[a-z0-9)]\.)\s+(?=[A-Z])/)[0];
  return s.length > 260 ? `${s.slice(0, 257).replace(/\s+\S*$/, "")}…` : s;
}

/** Of the sentences behind a goal, the one that states its figure; the first may only recall the old goal. */
export function wordsFor(goal: string, said: string[]): string | null {
  const wanted = figures(goal.replace(/\b(?:FY|Q|H)\s?\d+/gi, " "));
  return (wanted.length ? said.find((s) => figures(s).some((f) => wanted.includes(f))) : said[0]) ?? null;
}

export async function gatherInputs(opts: GatherOptions = {}): Promise<MarketingInputs | null> {
  const log = opts.log ?? (() => {});
  const [sessions, firstData] = await Promise.all([sessionDates(), getScanData().catch(() => null)]);
  let data = firstData;

  const stale = data && sessions[0] && istDate(data.snap.asOf) < sessions[0];
  if ((!data || stale) && opts.warm) {
    log(data ? `scan figures are for ${istDate(data.snap.asOf)}, rebuilding for ${sessions[0]}` : "no cached market snapshot, building one (a few minutes)");
    await Promise.all([warmTechnicals().catch(() => null), data ? null : warmUniverse().catch(() => 0)]);
    data = await getScanData().catch(() => null);
  }
  if (!data) return null;
  const { snap, universe, results } = data;

  // Day moves: today's quotes when asked for, otherwise those the universe holds.
  const day = new Map<string, number>();
  for (const row of universe) if (finite(row.quote?.changePct)) day.set(row.entry.symbol, row.quote!.changePct);
  if (opts.freshQuotes) {
    const quotes = await getQuotes(universe.map((r) => ({ symbol: r.entry.symbol, exchange: r.entry.exchange }))).catch(() => []);
    for (const q of quotes) if (finite(q.changePct)) day.set(q.symbol, q.changePct);
    log(`fresh quotes for ${quotes.length} of ${universe.length} companies`);
  }
  // Beyond 25% in a day is almost always an unadjusted split or bonus.
  for (const [s, d] of day) if (Math.abs(d) > 25) day.delete(s);

  const bySymbol = new Map(universe.map((r) => [r.entry.symbol, r]));
  const mcap = (r: UniverseRow) => (finite(r.fundamentals?.marketCap) ? r.fundamentals!.marketCap! : null);

  // Breadth and sectors
  const moves = [...day.values()];
  let highs = 0;
  let lows = 0;
  for (const [, t] of Object.entries(snap.rows)) {
    if (t.r1y === null) continue;
    if (t.sessionsSinceHigh === 0 && t.gapFromHigh === 0) highs++;
    if (t.gapFromLow === 0) lows++;
  }
  const breadth = moves.length ? { up: moves.filter((d) => d > 0).length, down: moves.filter((d) => d < 0).length, flat: moves.filter((d) => d === 0).length, highs, lows } : null;
  const bySector = new Map<string, number[]>();
  for (const [s, d] of day) {
    const sec = bySymbol.get(s)?.entry.sector;
    if (sec && sec !== "Other") bySector.set(sec, [...(bySector.get(sec) ?? []), d]);
  }
  const sectors = [...bySector].filter(([, v]) => v.length >= 5).map(([name, v]) => ({ name, changePct: v.reduce((a, b) => a + b, 0) / v.length, n: v.length })).sort((a, b) => b.changePct - a.changePct);

  // Movers among companies large enough to matter
  const sizable: Mover[] = [...day].flatMap(([s, d]) => {
    const r = bySymbol.get(s);
    const mc = r ? mcap(r) : null;
    return r && mc !== null && mc >= SIZABLE ? [{ symbol: s, name: r.entry.name, sector: r.entry.sector, changePct: d, price: r.quote?.lastPrice ?? snap.rows[s]?.close ?? null, mcap: mc }] : [];
  }).sort((a, b) => b.changePct - a.changePct);
  // A share split makes the day's change unreliable for a session or two, so those companies are left out.
  const ends = { up: sizable.slice(0, 8), down: [...sizable].reverse().slice(0, 8) };
  const split = await recentlySplit([...ends.up, ...ends.down].map((m) => m.symbol));
  const pick = (ms: typeof sizable) => ms.filter((m) => !split.has(m.symbol)).slice(0, 5);
  const movers = { up: pick(ends.up).filter((m) => m.changePct > 0), down: pick(ends.down).filter((m) => m.changePct < 0) };

  // Scans
  const bigFirst = (syms: string[]) => [...syms].sort((a, b) => (mcap(bySymbol.get(b)!) ?? 0) - (mcap(bySymbol.get(a)!) ?? 0));
  const scans: ScanSummary[] = SCANS.map((s) => {
    const list = results.byScan[s.id] ?? [];
    const before = s.id in PRICE_RULES ? snap.weekAgo?.[s.id] : undefined;
    const was = before ? new Set(before) : null;
    return {
      id: s.id, name: s.name, group: s.group, finds: s.finds, rule: s.rule,
      count: results.counts[s.id] ?? list.length,
      fresh: was ? list.filter((x) => !was.has(x)).length : null,
      names: bigFirst(list.filter((x) => bySymbol.has(x))).slice(0, 3).map((x) => ({ symbol: x, name: bySymbol.get(x)!.entry.name })),
      record: recordOf(snap.record.scans[s.id]),
    };
  });

  // Earnings calls
  const calls: Record<string, Concall> = await getConcalls().catch(() => ({}));
  const now = Date.now();
  const outlookChange = (c: { said: string[] }, o: { text: string; said: number[]; before?: string }): OutlookChange => ({ text: o.text, words: wordsFor(o.text, o.said.flatMap((i) => c.said[i] ?? [])), before: o.before ?? null });
  const recentCalls: CallSummary[] = Object.entries(calls).flatMap(([symbol, c]) => {
    const row = bySymbol.get(symbol);
    if (!row || now - Date.parse(c.at) > CALL_WINDOW_MS) return [];
    return [{
      symbol, name: row.entry.name, sector: row.entry.sector, at: c.at, kind: c.kind,
      headline: c.headline.map((b) => b.text),
      raised: c.outlook.filter((o) => o.change === "raised").map((o) => outlookChange(c, o)),
      cut: c.outlook.filter((o) => o.change === "cut").map((o) => outlookChange(c, o)),
    }];
  }).sort((a, b) => b.at.localeCompare(a.at));

  // Stock of the day candidates
  const pes = new Map<string, number[]>();
  for (const r of universe) {
    const pe = r.fundamentals?.trailingPE;
    if (finite(pe) && pe > 0 && pe < 300) pes.set(r.entry.sector, [...(pes.get(r.entry.sector) ?? []), pe]);
  }
  const scanName = new Map(SCANS.map((s) => [s.id, s]));
  const stocks: (StockFacts & { score: number })[] = universe.flatMap((r) => {
    const mc = mcap(r);
    if (mc === null || mc < KNOWN) return [];
    const sym = r.entry.symbol;
    const t = snap.rows[sym];
    const d = day.get(sym) ?? null;
    const hits = (results.bySymbol[sym] ?? []).map((id) => scanName.get(id)).filter((s) => !!s);
    const c = calls[sym] as Concall | undefined;
    const recentCall = c && now - Date.parse(c.at) < 7 * 86_400_000 ? { at: c.at, kind: c.kind, headline: c.headline.map((b) => b.text) } : null;
    const score = Math.abs(d ?? 0) + (recentCall ? 3 : 0) + Math.min(hits.length, 6) * 0.25;
    if (score < 2) return [];
    const f = r.fundamentals;
    return [{
      symbol: sym, name: r.entry.name, sector: r.entry.sector, industry: r.entry.industry ?? f?.industry ?? null,
      about: null,
      price: r.quote?.lastPrice ?? t?.close ?? null, dayPct: d, r1y: t?.r1y ?? null, mcap: mc,
      pe: finite(f?.trailingPE) && f!.trailingPE! > 0 ? f!.trailingPE! : null,
      sectorPe: median(pes.get(r.entry.sector) ?? []),
      roe: finite(f?.returnOnEquity) ? f!.returnOnEquity! * 100 : null,
      debtToEquity: finite(f?.debtToEquity) ? f!.debtToEquity! / 100 : null,
      strength: t?.strength ?? null,
      scans: hits.filter((s) => s.group !== "Caution").map((s) => s.name),
      cautions: hits.filter((s) => s.group === "Caution").map((s) => s.name),
      call: recentCall,
      score,
    }];
  });
  stocks.sort((a, b) => b.score - a.score);
  // The shared list of companies leaves their descriptions out to stay small, so the candidates get theirs here.
  const candidates = await Promise.all(stocks.slice(0, 30).map(async ({ score: _score, ...s }) => {
    const f = await getFundamentals(s.symbol, bySymbol.get(s.symbol)!.entry.exchange).catch(() => null);
    return { ...s, about: firstSentence(f?.longBusinessSummary) };
  }));

  const indices = await confirmedMoves(await getAllIndices().catch(() => []));
  // Forum and headline counts; the post is skipped when they cannot be fetched in time.
  const buzzPayload = await Promise.race([getRedditBuzz().catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 25_000))]);
  const buzz = buzzPayload?.items?.length
    ? buzzPayload.items.filter((b) => b.mentions + b.newsCount >= 2).slice(0, 5).map((b) => ({ symbol: b.entry.symbol, name: b.entry.name, posts: b.mentions, headlines: b.newsCount, dayPct: day.get(b.entry.symbol) ?? null }))
    : null;
  const slugOf = new Map<string, string>(INDICES.map((i) => [i.name, i.slug]));
  const w = summariseWeek(snap, results);

  return {
    builtAt: now,
    session: sessions[0] ?? istDate(snap.asOf),
    previousSession: sessions[1] ?? null,
    dataAsOf: istDate(snap.asOf),
    covered: universe.length,
    nifty: { r1w: snap.nifty.r1w, r1m: snap.nifty.r1m, r1y: snap.nifty.r1y },
    indices: indices.map((i) => ({ name: i.name, slug: slugOf.get(i.name) ?? "", price: i.lastPrice, changePct: i.changePct })),
    breadth,
    sectors,
    movers,
    scans,
    anyRecord: recordOf(snap.record.any),
    recordFrom: snap.record.from ? istDate(snap.record.from) : null,
    recordTo: snap.record.to ? istDate(snap.record.to) : null,
    calls: recentCalls,
    stocks: candidates,
    week: {
      asOf: istDate(w.asOf), nifty: w.nifty, rose: w.rose, above200: w.above200,
      up: w.up.map((m) => ({ symbol: m.s, name: m.n, r: m.r })),
      down: w.down.map((m) => ({ symbol: m.s, name: m.n, r: m.r })),
      sectors: w.sectors,
    },
    buzz: buzz?.length ? buzz : null,
  };
}
