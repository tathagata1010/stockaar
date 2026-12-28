// What someone's shares are worth and how they got there. Pure sums, run in their own browser.
// Every trade is first put in today's shares, so a split or bonus since then changes nothing.
import { grownBy } from "@/lib/payouts";
import type { Book, Held, Saved, Trade } from "./types";

export const DAY_MS = 86_400_000;
const at = (day: string) => Date.parse(day);
export const daysBetween = (a: string, b: string) => Math.round((at(b) - at(a)) / DAY_MS);
/** Shares bought are held over a year from the day after this many days. */
const YEAR = 365;

type Lot = { day: string; q: number; p: number };
export type Holding = {
  s: string; n: string; c: string;
  q: number; a: number;
  /** What was paid for the shares still held, what they are worth, and the difference. */
  cost: number; price: number | null; value: number; gain: number; gainPct: number;
  /** Rupees gained or lost today. */
  today: number;
  /** Percent of everything held. */
  share: number;
  /** Bought on, when the trades say. */
  since: string | null;
  /** A business was split off after it was bought: the day. */
  split: string | null;
  /** The next shares to have been held a year, and their gain so far. */
  soon: { day: string; gain: number } | null;
};
export type Sold = { s: string; n: string; q: number; made: number; got: number; last: string; /** Percent the share has moved since the last sale. */ since: number | null };
export type Problem = { s: string; n: string; says: string };
export type Worked = {
  day: string;
  holdings: Holding[];
  /** Held, but not a company or fund we follow: only its cost is known. */
  unknown: Held[];
  cost: number; value: number; gain: number; gainPct: number; today: number; todayPct: number;
  sectors: { c: string; value: number; share: number }[];
  sold: Sold[]; made: number;
  /** Received so far, by the trades. Null when there are none. */
  dividends: number | null;
  /** A year's dividends on the shares held, at what was paid in the past twelve months. */
  income: number;
  /** Yearly return on the money while it was invested, in percent. Null without trades, or under a year. */
  yearly: number | null;
  /** The same money put in the Nifty 50 on the same days, beside what the shares made. */
  nifty: { yours: number; its: number; put: number; from: string } | null;
  /** Holdings and past holdings the yearly figures cover, of how many. */
  covers: { of: number; all: number };
  problems: Problem[];
};

/** Yearly rate at which the payments grow into the sums taken out. Payments in are minus. */
export function yearlyRate(flows: { day: string; amount: number }[]): number | null {
  if (!flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) return null;
  const end = flows.reduce((m, f) => (f.day > m ? f.day : m), ""), from = flows.reduce((m, f) => (f.day < m ? f.day : m), end);
  if (daysBetween(from, end) < YEAR * 0.95) return null;
  const worth = (r: number) => flows.reduce((s, f) => s + f.amount * (1 + r) ** (daysBetween(f.day, end) / 365.25), 0);
  let lo = -0.99, hi = 10;
  // Falls as the rate rises, for money that goes in before it comes out.
  if (worth(lo) < 0 === worth(hi) < 0) return null;
  const falling = worth(lo) > worth(hi);
  for (let i = 0; i < 90; i++) { const mid = (lo + hi) / 2; if (worth(mid) > 0 === falling) lo = mid; else hi = mid; }
  return ((lo + hi) / 2) * 100;
}

/** The Nifty's close on a day, or the last one before it. */
export function niftyOn(nifty: Book["nifty"], day: string): number | null {
  let lo = 0, hi = nifty.days.length - 1;
  if (hi < 0 || day < nifty.days[0]) return null;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (nifty.days[mid] <= day) lo = mid; else hi = mid - 1; }
  return nifty.closes[lo];
}

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, 0.005 * Math.max(a, b));
const count = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function workOut(saved: Saved, book: Book, live: (s: string) => readonly [price: number, pct: number] | undefined, day: string): Worked {
  const price = (s: string) => live(s)?.[0] ?? book.stocks[s]?.p ?? null, move = (s: string) => live(s)?.[1] ?? book.stocks[s]?.d ?? 0;
  const name = (s: string) => book.stocks[s]?.n ?? s, problems: Problem[] = [];
  const bySymbol = new Map<string, Trade[]>();
  for (const t of saved.trades) { const grew = grownBy(book.payouts[t.s], t.day), list = bySymbol.get(t.s) ?? []; list.push({ ...t, q: t.q * grew, p: t.p / grew }); bySymbol.set(t.s, list); }

  // First bought, first sold, which is also how gains are taxed.
  const opened = new Map<string, { lots: Lot[]; over: number }>(), sold: Sold[] = [];
  for (const [s, list] of bySymbol) {
    const lots: Lot[] = [];
    let over = 0, made = 0, got = 0, q = 0, last = "", lastPrice = 0;
    // On one day, purchases count before sales.
    for (const t of [...list].sort((a, b) => a.day.localeCompare(b.day) || Number(b.buy) - Number(a.buy))) {
      if (t.buy) { lots.push({ day: t.day, q: t.q, p: t.p }); continue; }
      let rest = t.q;
      while (rest > 1e-6 && lots.length) {
        const lot = lots[0], n = Math.min(rest, lot.q);
        made += n * (t.p - lot.p); got += n * t.p; q += n; rest -= n; lot.q -= n;
        if (lot.q < 1e-6) lots.shift();
      }
      if (rest > 0.01) over += rest;
      last = t.day; lastPrice = t.p;
    }
    if (q > 0) { const p = price(s); sold.push({ s, n: name(s), q, made, got, last, since: p && lastPrice ? (p / lastPrice - 1) * 100 : null }); }
    if (over > 0.01) problems.push({ s, n: name(s), says: `Your files show ${count(over)} more shares sold than bought. The purchase is in an earlier file, so it is left out of the yearly return.` });
    opened.set(s, { lots: lots.filter((l) => l.q > 0.001), over });
  }

  const fromTrades = new Map([...opened].map(([s, o]) => [s, o.lots.reduce((n, l) => n + l.q, 0)]));
  const grown = (h: Held): Held => { const g = saved.heldOn ? grownBy(book.payouts[h.s], saved.heldOn) : 1; return { s: h.s, q: h.q * g, a: h.a / g }; };
  // A holdings file is the broker's own word on what is held now. Without one the trades have to say.
  const now: Held[] = saved.held.length ? saved.held.map(grown) : [...opened].flatMap(([s, o]) => { const q = fromTrades.get(s)!; return q > 0.001 ? [{ s, q, a: o.lots.reduce((n, l) => n + l.q * l.p, 0) / q }] : []; });
  const traced = new Set<string>();
  for (const [s, o] of opened) {
    const h = now.find((x) => x.s === s), q = fromTrades.get(s)!;
    if (o.over <= 0.01 && near(h?.q ?? 0, q)) { traced.add(s); continue; }
    if (o.over > 0.01) continue;
    problems.push({ s, n: name(s), says: h ? `You hold ${count(h.q)}, but your trades add up to ${count(q)}. A trade file may be missing.` : `Your trades leave ${count(q)} shares, but they are not in your holdings file.` });
  }

  const holdings: Holding[] = now.flatMap((h) => {
    const x = book.stocks[h.s], p = price(h.s);
    if (!x || p === null) return [];
    const cost = h.q * h.a, value = h.q * p, pct = move(h.s), lots = traced.has(h.s) ? opened.get(h.s)!.lots : [], since = lots[0]?.day ?? null;
    const next = lots.find((l) => daysBetween(l.day, day) <= YEAR);
    return [{
      s: h.s, n: x.n, c: x.c, q: h.q, a: h.a, cost, price: p, value, gain: value - cost, gainPct: cost > 0 ? (value / cost - 1) * 100 : 0, today: value - value / (1 + pct / 100), share: 0, since,
      split: book.payouts[h.s]?.x?.filter((d) => since !== null && d > since).at(-1) ?? null,
      soon: next ? { day: new Date(at(next.day) + (YEAR + 1) * DAY_MS).toISOString().slice(0, 10), gain: next.q * (p - next.p) } : null,
    }];
  }).sort((a, b) => b.value - a.value);
  const sum = (f: (h: Holding) => number) => holdings.reduce((n, h) => n + f(h), 0);
  const cost = sum((h) => h.cost), value = sum((h) => h.value), today = sum((h) => h.today);
  for (const h of holdings) h.share = value > 0 ? (h.value / value) * 100 : 0;
  const by = new Map<string, number>();
  for (const h of holdings) by.set(h.c, (by.get(h.c) ?? 0) + h.value);

  // The yearly figures use only companies whose every trade is known, with what is left valued today.
  const flows: { day: string; amount: number }[] = [];
  let put = 0, back = 0, left = 0, units: number | null = 0, received = 0, from = day;
  for (const s of traced) {
    const list = bySymbol.get(s)!, p = price(s), open = fromTrades.get(s)!;
    if (p === null && open > 0.001) { traced.delete(s); continue; }
    left += open * (p ?? 0);
    for (const t of list) {
      const amount = t.q * t.p, level = niftyOn(book.nifty, t.day);
      flows.push({ day: t.day, amount: t.buy ? -amount : amount });
      if (t.buy) put += amount; else back += amount;
      if (t.day < from) from = t.day;
      units = units === null || level === null ? null : units + (t.buy ? amount : -amount) / level;
    }
  }
  for (const [s, list] of bySymbol) for (const [on, rupees] of book.payouts[s]?.d ?? []) {
    const had = list.reduce((n, t) => (t.day < on ? n + (t.buy ? t.q : -t.q) : n), 0);
    if (had > 0) received += (had / grownBy(book.payouts[s], on)) * rupees;
  }
  const level = book.nifty.closes.at(-1) ?? 0, yearAgo = new Date(at(day) - YEAR * DAY_MS).toISOString().slice(0, 10);
  // Taking out more than the Nifty would have held leaves nothing to compare.
  const its = units !== null && units >= 0 && put > 0 ? units * level + back - put : null;
  return {
    day, holdings, unknown: now.filter((h) => !holdings.some((x) => x.s === h.s)),
    cost, value, gain: value - cost, gainPct: cost > 0 ? (value / cost - 1) * 100 : 0, today, todayPct: value - today > 0 ? (today / (value - today)) * 100 : 0,
    sectors: [...by].map(([c, v]) => ({ c, value: v, share: (v / value) * 100 })).sort((a, b) => b.value - a.value),
    sold: sold.sort((a, b) => b.last.localeCompare(a.last)), made: sold.reduce((n, x) => n + x.made, 0),
    dividends: saved.trades.length ? received : null,
    income: sum((h) => h.q * (book.payouts[h.s]?.d ?? []).reduce((n, [on, rupees]) => (on > yearAgo ? n + rupees / grownBy(book.payouts[h.s], on) : n), 0)),
    yearly: flows.length ? yearlyRate([...flows, { day, amount: left }]) : null,
    nifty: its === null ? null : { yours: left + back - put, its, put, from },
    covers: { of: traced.size, all: new Set([...now.map((h) => h.s), ...bySymbol.keys()]).size },
    problems,
  };
}

/** The holdings whose gains, or losses, make up most of the total, largest first. */
export function mostOf(w: Worked): { up: Holding[]; down: Holding[]; /** Share of all gains made by the first two, in percent. */ two: number } {
  const up = w.holdings.filter((h) => h.gain > 0).sort((a, b) => b.gain - a.gain), down = w.holdings.filter((h) => h.gain < 0).sort((a, b) => a.gain - b.gain), all = up.reduce((n, h) => n + h.gain, 0);
  return { up, down, two: all > 0 ? (up.slice(0, 2).reduce((n, h) => n + h.gain, 0) / all) * 100 : 0 };
}
