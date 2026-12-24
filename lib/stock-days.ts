// A year of closes, money traded and delivery for every covered stock, from the file NSE
// publishes after each close. "Delivery" is the part of the day's trading that buyers kept
// overnight instead of selling the same day, so it separates people who wanted to own the
// stock from people trading the day's swings.
//
// Stored as short strings, one per stock and measure: a year of the whole market fits in
// about a megabyte. Numbers are kept on a log scale, accurate to well under a tenth of a percent.

export type StockDays = {
  /** Sessions, oldest first. */
  days: string[];
  /** Close (3 letters a day), money traded (2) and delivery (1). A blank means no trading that day. */
  rows: Record<string, { c: string; v: string; d: string }>;
};

/* ---------- Packing ---------- */

/** 101 letters that need no escaping in JSON: enough for 0 to 100 percent in one. */
const LETTERS = [...Array.from({ length: 92 }, (_, i) => 35 + i).filter((c) => c !== 92), ...Array.from({ length: 10 }, (_, i) => 192 + i)].map((c) => String.fromCharCode(c)).join("");
const BASE = LETTERS.length;
const valueOf = new Map([...LETTERS].map((ch, i) => [ch, i]));

/** A positive number in `width` letters, spread evenly over ₹0.01 to 10 million by ratio. */
const LOW = Math.log(0.01), SPAN = Math.log(1e7) - LOW;
export function packNumber(v: number | null, width: number): string {
  if (v === null || !(v > 0)) return " ".repeat(width);
  const top = BASE ** width - 1;
  let n = Math.round(Math.min(1, Math.max(0, (Math.log(v) - LOW) / SPAN)) * top);
  let out = "";
  for (let i = 0; i < width; i++) { out = LETTERS[n % BASE] + out; n = Math.floor(n / BASE); }
  return out;
}
export function unpackNumber(s: string, width: number): number | null {
  if (s.length !== width || s[0] === " ") return null;
  let n = 0;
  for (const ch of s) n = n * BASE + (valueOf.get(ch) ?? 0);
  return Math.exp(LOW + (n / (BASE ** width - 1)) * SPAN);
}
const packShare = (p: number | null) => (p === null ? " " : LETTERS[Math.max(0, Math.min(100, Math.round(p)))]);
const unpackShare = (ch: string) => (ch === " " ? null : valueOf.get(ch) ?? null);

const C = 3, V = 2;
export type StockDay = { day: string; close: number | null; /** Money traded, in ₹ lakh. */ traded: number | null; /** Percent of it taken for delivery. */ delivery: number | null };
export function seriesOf(file: StockDays, symbol: string): StockDay[] {
  const r = file.rows[symbol];
  if (!r) return [];
  return file.days.map((day, i) => ({ day, close: unpackNumber(r.c.slice(i * C, i * C + C), C), traded: unpackNumber(r.v.slice(i * V, i * V + V), V), delivery: unpackShare(r.d[i] ?? " ") }));
}

/* ---------- Reading NSE's file ---------- */

export type DayReading = { close: number; traded: number; delivery: number | null };
/** Ordinary shares, including those that may only be bought for delivery (BE, BZ). */
const SERIES = new Set(["EQ", "BE", "BZ"]);

export function readStockFile(text: string): Map<string, DayReading> {
  const out = new Map<string, DayReading>();
  const lines = text.split(/\r?\n/);
  const head = (lines[0] ?? "").split(",").map((h) => h.trim());
  const at = (name: string) => head.indexOf(name);
  const [s, series, close, traded, share] = [at("SYMBOL"), at("SERIES"), at("CLOSE_PRICE"), at("TURNOVER_LACS"), at("DELIV_PER")];
  if (s < 0 || close < 0 || traded < 0) return out;
  for (const line of lines.slice(1)) {
    const c = line.split(",").map((x) => x.trim());
    if (!SERIES.has(c[series])) continue;
    const reading = { close: Number(c[close]), traded: Number(c[traded]), delivery: c[share] && c[share] !== "-" ? Number(c[share]) : c[series] === "EQ" ? null : 100 };
    if (reading.close > 0) out.set(c[s], reading);
  }
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "23-Dec-2026" or "23-12-2026" as 2026-12-23. */
export function isoDay(text: string): string | null {
  const m = /^\s*(\d{1,2})-(\d{1,2}|[A-Za-z]{3})-(\d{4})\s*$/.exec(text);
  const month = m && (/^\d/.test(m[2]) ? Number(m[2]) : MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) + 1);
  return m && month ? `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}
/**
 * Whether a file is for the day in its name. On some holidays NSE publishes the last
 * session's file again under the holiday's date (15 January 2026), and that is not a session.
 */
export function isFor(day: string, text: string, column: string): boolean {
  const lines = text.split(/\r?\n/, 2);
  const at = (lines[0] ?? "").split(",").findIndex((h) => h.trim().toLowerCase() === column);
  const inside = at < 0 ? null : isoDay((lines[1] ?? "").split(",")[at] ?? "");
  return inside === null || inside === day;
}

/**
 * Stocks whose first price of the day is far enough from the last close held to be a split
 * or bonus (the smallest common one, 1:10, takes off 9%), with that first price over the close.
 */
export function gapsIn(file: StockDays, text: string, symbols: Iterable<string>): Map<string, number> {
  const out = new Map<string, number>();
  const lines = text.split(/\r?\n/), head = (lines[0] ?? "").split(",").map((h) => h.trim());
  const [s, series, open] = ["SYMBOL", "SERIES", "OPEN_PRICE"].map((n) => head.indexOf(n));
  if (s < 0 || open < 0) return out;
  const want = new Set(symbols);
  for (const line of lines.slice(1)) {
    const c = line.split(",").map((x) => x.trim());
    if (!want.has(c[s]) || !SERIES.has(c[series])) continue;
    const held = file.rows[c[s]]?.c.trimEnd(), last = held ? unpackNumber(held.slice(-C), C) : null, first = Number(c[open]);
    if (last && first > 0 && (first / last < 0.93 || first / last > 1.5)) out.set(c[s], first / last);
  }
  return out;
}

/**
 * Fund houses divide their units by 10 or 100, and NSE's list of corporate actions leaves that
 * out. No fund here can lose half its value overnight, so a first price that lands on one of
 * these exact divisions is a split.
 */
export function unitSplits(gaps: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [symbol, gap] of gaps) {
    const by = [2, 4, 5, 10, 20, 50, 100].find((n) => Math.abs(gap * n - 1) < 0.12);
    if (by) out.set(symbol, 1 / by);
  }
  return out;
}

export const KEEP_DAYS = 252;
export const emptyStockDays = (): StockDays => ({ days: [], rows: {} });

export type CorporateAction = { symbol: string; exDate: string; subject: string };
/**
 * What a share price is multiplied by on the day of a split or bonus: a 1:1 bonus halves it.
 * Null for anything else. NSE's daily file does not mark these days, but its list of
 * corporate actions names every one with its exact terms.
 */
export function splitFactor(subject: string): number | null {
  let f = 1;
  for (const m of subject.matchAll(/bonus\s+(\d+)\s*:\s*(\d+)/gi)) f *= Number(m[2]) / (Number(m[1]) + Number(m[2]));
  for (const m of subject.matchAll(/(?:split|consolidation)[^]*?from\s+r[se]\.?\s*([\d.]+)[^]*?to\s+r[se]\.?\s*([\d.]+)/gi)) f *= Number(m[2]) / Number(m[1]);
  return f !== 1 && f > 0 && Number.isFinite(f) ? f : null;
}
/** Factors by day and symbol, from NSE's list. A split and a bonus on one day are combined. */
export function splitsByDay(actions: CorporateAction[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  const seen = new Set<string>();
  for (const a of actions) {
    const f = splitFactor(a.subject);
    const day = isoDay(a.exDate);
    if (f === null || !day || seen.has(`${a.symbol}|${a.exDate}|${a.subject}`)) continue;
    seen.add(`${a.symbol}|${a.exDate}|${a.subject}`);
    const on = out.get(day) ?? new Map<string, number>();
    on.set(a.symbol, (on.get(a.symbol) ?? 1) * f);
    out.set(day, on);
  }
  return out;
}

/** Adds one session. `symbols` are the stocks to keep, `splits` the factors of that day (see splitsByDay). */
export function addStockDay(file: StockDays, day: string, text: string, symbols: Iterable<string>, splits?: Map<string, number>): boolean {
  if (file.days.length && day <= file.days.at(-1)!) return false;
  const readings = readStockFile(text);
  if (readings.size < 500 || !isFor(day, text, "date1")) return false;
  const n = file.days.length;
  for (const symbol of symbols) {
    const now = readings.get(symbol);
    let r = file.rows[symbol];
    if (!r && !now) continue;
    r ??= file.rows[symbol] = { c: "", v: "", d: "" };
    r.c = r.c.padEnd(n * C); r.v = r.v.padEnd(n * V); r.d = r.d.padEnd(n);
    const factor = splits?.get(symbol);
    if (factor) {
      r.c = r.c.replace(/[^]{3}/g, (s) => { const v = unpackNumber(s, C); return packNumber(v === null ? null : v * factor, C); });
    }
    r.c += packNumber(now?.close ?? null, C); r.v += packNumber(now?.traded ?? null, V); r.d += packShare(now?.delivery ?? null);
  }
  file.days.push(day);
  const extra = file.days.length - KEEP_DAYS;
  if (extra > 0) {
    file.days.splice(0, extra);
    for (const r of Object.values(file.rows)) { r.c = r.c.slice(extra * C); r.v = r.v.slice(extra * V); r.d = r.d.slice(extra); }
  }
  for (const [symbol, r] of Object.entries(file.rows)) {
    // Not one trade in the days held: it has left the exchange.
    if (!r.c.trim()) { delete file.rows[symbol]; continue; }
    r.c = r.c.padEnd(file.days.length * C); r.v = r.v.padEnd(file.days.length * V); r.d = r.d.padEnd(file.days.length);
  }
  return true;
}

/* ---------- Delivery, volume and shapes ---------- */

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export type DeliveryView = {
  /** Latest session with trading. */
  day: string;
  /** Percent of the day's trading taken for delivery, and the average of the 20 sessions before. */
  share: number; usualShare: number;
  /** Money taken for delivery, in ₹ lakh, and against the average of the 20 sessions before. */
  kept: number; keptTimes: number;
  /** Money traded, against the average of the 20 sessions before. */
  tradedTimes: number;
  /** Price change on the day, in percent. */
  move: number;
};
/** The reading at `end`. Null without 20 earlier sessions of trading. */
export function deliveryAt(s: StockDay[], end = s.length - 1): DeliveryView | null {
  const now = s[end], before = s[end - 1];
  if (!now?.close || !before?.close || now.traded === null || now.delivery === null || end < 20) return null;
  const past = s.slice(end - 20, end).filter((d) => d.traded !== null && d.delivery !== null);
  if (past.length < 15) return null;
  const kept = (now.traded * now.delivery) / 100;
  const usualKept = mean(past.map((d) => (d.traded! * d.delivery!) / 100)), usualTraded = mean(past.map((d) => d.traded!));
  if (!usualKept || !usualTraded) return null;
  return { day: now.day, share: now.delivery, usualShare: Math.round(mean(past.map((d) => d.delivery!))), kept, keptTimes: kept / usualKept, tradedTimes: now.traded / usualTraded, move: (now.close / before.close - 1) * 100 };
}

/* ---------- Levels ---------- */

export type Level = { id: "high" | "low" | "a20" | "a50" | "a200"; name: string; value: number; /** The day a high or low was set. */ day?: string };
type Traded = StockDay & { close: number };
/**
 * Splitting off a business can halve a price overnight, and prices from before it belong to
 * a different company. The closes from that day on, or null when nothing was split off.
 */
export function sincePartingOf(s: StockDay[]): { day: string; closes: Traded[] } | null {
  const all = s.filter((d): d is Traded => d.close !== null);
  const at = all.findLastIndex((d, i) => i > 0 && d.close < all[i - 1].close * 0.55);
  return at > 0 ? { day: all[at].day, closes: all.slice(at) } : null;
}
/** The averages and yearly extremes most people look at, highest first. All from closing prices. */
export function levelsOf(s: StockDay[]): Level[] {
  const parted = sincePartingOf(s);
  const closes = parted?.closes ?? s.filter((d): d is Traded => d.close !== null);
  if (closes.length < 20) return [];
  const span = parted ? "since the demerger" : null;
  const average = (n: number) => (closes.length >= n ? mean(closes.slice(-n).map((d) => d.close)) : null);
  const top = closes.reduce((a, b) => (b.close >= a.close ? b : a)), low = closes.reduce((a, b) => (b.close <= a.close ? b : a));
  const out: Level[] = [{ id: "high", name: span ? `High ${span}` : "52-week high", value: top.close, day: top.day }, { id: "low", name: span ? `Low ${span}` : "52-week low", value: low.close, day: low.day }];
  for (const [id, n] of [["a20", 20], ["a50", 50], ["a200", 200]] as const) { const v = average(n); if (v !== null) out.push({ id, name: `${n}-day average`, value: v }); }
  return out.sort((a, b) => b.value - a.value);
}
