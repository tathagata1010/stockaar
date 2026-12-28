// Splits, bonuses, dividends and spun-off businesses since 2015, from NSE's own list of
// corporate actions. Someone who bought ten shares before a 1:1 bonus holds twenty now, so
// without this every old trade would show a loss that never happened.
import { isoDay, splitFactor, type CorporateAction } from "./stock-days";

/** `s` what each split or bonus multiplied the shares by, `d` rupees a share as paid, `x` days a business was split off. */
export type Payouts = { s?: [day: string, times: number][]; d?: [day: string, rupees: number][]; x?: string[] };
export type PayoutFile = { /** Complete up to here. */ to: string; rows: Record<string, Payouts> };

/** Rupees a share in one line of NSE's list. A final and a special dividend on one day are added up. */
export function dividendIn(subject: string): number | null {
  let sum = 0;
  for (const part of subject.split(/\/(?!-)/)) {
    if (!/divid|\bdiv\b/i.test(part) || /debenture|preference/i.test(part)) continue;
    // "Dividend - Rs 10 Per Share + Special Dividend Rs 2 Per Share": every amount given per share counts.
    for (const m of part.matchAll(/r[se]\.?\s*([\d.]*\d)\s*(?:\/-)?\s*(?:per\s*(?:equity\s*)?sh|p\/?s\b)/gi)) sum += Number(m[1]);
  }
  return sum > 0 && Number.isFinite(sum) ? +sum.toFixed(4) : null;
}

const isSpinOff = (subject: string) => /demerg/i.test(subject);

/** Adds NSE's rows to what is held. `find` gives our symbol for one of theirs, which may be an old name. */
export function addActions(file: PayoutFile, actions: (CorporateAction & { isin?: string })[], find: (symbol: string, isin?: string) => string | null, to: string): PayoutFile {
  const rows: Record<string, Payouts> = { ...file.rows }, seen = new Set<string>(), touched = new Set<string>();
  const row = (symbol: string): Payouts => {
    if (!touched.has(symbol)) { const r = rows[symbol] ?? {}; rows[symbol] = { s: [...(r.s ?? [])], d: [...(r.d ?? [])], x: [...(r.x ?? [])] }; touched.add(symbol); }
    return rows[symbol];
  };
  const had = new Map<string, Set<string>>();
  const known = (symbol: string, list: "s" | "d") => { const k = `${symbol}|${list}`; if (!had.has(k)) had.set(k, new Set((file.rows[symbol]?.[list] ?? []).map((e) => e[0]))); return had.get(k)!; };
  for (const a of actions) {
    const day = isoDay(a.exDate), symbol = day && find(a.symbol, a.isin);
    if (!day || !symbol) continue;
    // The same notice is often listed twice, once for each kind of share.
    const key = `${symbol}|${day}|${a.subject.toLowerCase().replace(/[^a-z0-9.:]/g, "")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const put = (list: "s" | "d", v: number, join: (a: number, b: number) => number) => {
      // Rows held from an earlier run stay as they are; two notices of this run for one day are joined.
      if (known(symbol, list).has(day)) return;
      const r = row(symbol)[list]!, same = r.find((e) => e[0] === day);
      if (same) same[1] = +join(same[1], v).toFixed(6); else r.push([day, +v.toFixed(6)]);
    };
    const f = splitFactor(a.subject), rs = dividendIn(a.subject);
    if (f !== null) put("s", 1 / f, (x, y) => x * y);
    if (rs !== null) put("d", rs, (x, y) => x + y);
    if (isSpinOff(a.subject) && !row(symbol).x!.includes(day)) row(symbol).x!.push(day);
  }
  for (const symbol of touched) {
    const r = rows[symbol];
    for (const list of ["s", "d"] as const) { r[list]!.sort((a, b) => a[0].localeCompare(b[0])); if (!r[list]!.length) delete r[list]; }
    r.x!.sort(); if (!r.x!.length) delete r.x;
    if (!r.s && !r.d && !r.x) delete rows[symbol];
  }
  return { to: to > file.to ? to : file.to, rows };
}

/** Splits alone, worked out from the prices on a day NSE's list could not be read. `factors` are what the price was multiplied by. */
export function addSplits(file: PayoutFile, day: string, factors: Map<string, number> | undefined): PayoutFile {
  const rows = { ...file.rows };
  for (const [symbol, f] of factors ?? []) {
    const r = rows[symbol] ?? {};
    if (f > 0 && f !== 1 && !r.s?.some((e) => e[0] === day)) rows[symbol] = { ...r, s: [...(r.s ?? []), [day, +(1 / f).toFixed(6)]] };
  }
  return { ...file, rows };
}

/** How many of today's shares one share of that day has become. A share bought on the day itself already has its split. */
export function grownBy(p: Payouts | undefined, day: string): number {
  return (p?.s ?? []).reduce((n, [on, times]) => (on > day ? n * times : n), 1);
}
