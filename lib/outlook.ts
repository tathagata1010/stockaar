// What management expects, for every company we have read. Two sources are joined:
// call summaries (concall-seed.json, `npm run concalls`), the older guidance-only read
// (outlook-seed.json), and the signals the guidance job adds to the database every day.
import { cache } from "react";
import { changesOf, getConcalls } from "./concalls";
import { getRecentGuidance } from "./guidance";
import { expectationsOf, type Concall } from "./guidance/concall";
import { viewOf, type Outlook, type OutlookItem } from "./outlook-view";
import seed from "./outlook-seed.json";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";

type Seed = Record<string, { at: string; url: string; kind: "call" | "presentation"; items: OutlookItem[]; raised?: number; cut?: number }>;
type Signal = { symbol: string; at: string; url: string | null; item: OutlookItem };

const KEY = "outlook-signals:v1";
const REFRESH_SEC = 3600;
/** Two quarters. Older expectations have usually been met, missed or replaced. */
const MAX_AGE_MS = 200 * 86_400_000;
const MAX_ITEMS = 10;

export function joinOutlooks(read: Seed, signals: Signal[], now: number): Record<string, Outlook> {
  const bySymbol = new Map<string, Signal[]>();
  for (const s of signals) bySymbol.set(s.symbol, [...(bySymbol.get(s.symbol) ?? []), s]);
  const out: Record<string, Outlook> = {};
  for (const symbol of new Set([...Object.keys(read), ...bySymbol.keys()])) {
    const base = read[symbol] && now - Date.parse(read[symbol].at) < MAX_AGE_MS ? read[symbol] : null;
    const extra = (bySymbol.get(symbol) ?? []).filter((s) => now - Date.parse(s.at) < MAX_AGE_MS).sort((a, b) => b.at.localeCompare(a.at));
    const seen = new Set<string>();
    const items = [...(base?.items ?? []), ...extra.map((s) => s.item)].filter((i) => {
      const key = i.quote.slice(0, 80).toLowerCase();
      return seen.has(key) ? false : (seen.add(key), true);
    }).slice(0, MAX_ITEMS);
    const view = viewOf(items);
    if (!view) continue;
    out[symbol] = {
      view, items,
      at: base?.at ?? extra[0].at, url: base?.url ?? extra[0].url, kind: base?.kind ?? "filing",
      ups: items.filter((i) => i.direction === "up").length, downs: items.filter((i) => i.direction === "down").length,
      ...(base?.raised !== undefined ? { raised: base.raised, cut: base.cut } : {}),
    };
  }
  return out;
}

async function getSignals(): Promise<Signal[]> {
  const held = await loadSnapshot<{ at: number; rows: Signal[] }>(KEY, REFRESH_SEC);
  if (held && Date.now() - held.at < REFRESH_SEC * 1000) return held.rows;
  const rows = (await getRecentGuidance({ limit: 1000 }).catch(() => [])).map((g) => ({
    symbol: g.symbol, at: g.filed_at, url: g.filing?.pdf_url ?? null,
    item: { metric: g.metric, direction: g.direction, value_text: g.value_text, timeframe: g.timeframe, quote: g.quote },
  }));
  if (!rows.length && held) return held.rows;
  await saveSnapshot(KEY, { at: Date.now(), rows }, 7 * 86_400, REFRESH_SEC);
  return rows;
}

/** A call summary replaces the older read of the same company, because it is newer or as new. */
export function fromCalls(read: Seed, calls: Record<string, Concall>): Seed {
  const out = { ...read };
  for (const [symbol, call] of Object.entries(calls)) {
    if (out[symbol] && out[symbol].at > call.at) continue;
    const { raised, cut } = changesOf(call);
    out[symbol] = { at: call.at, url: call.url, kind: call.kind, items: expectationsOf(call), ...(call.previousAt ? { raised, cut } : {}) };
  }
  return out;
}

let last: { signals: Signal[]; calls: Record<string, Concall>; out: Record<string, Outlook> } | null = null;

export const getOutlooks = cache(async (): Promise<Record<string, Outlook>> => {
  const [signals, calls] = await Promise.all([getSignals(), getConcalls()]);
  // The same object is returned until something new arrives, so scans are not worked out again.
  if (last?.signals !== signals || last.calls !== calls) last = { signals, calls, out: joinOutlooks(fromCalls(seed as Seed, calls), signals, Date.now()) };
  return last.out;
});
