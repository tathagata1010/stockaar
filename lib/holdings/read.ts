// Makes sense of a broker's table. Every broker names its columns differently and puts a few
// lines of its own on top, so the heading row is searched for rather than expected.
import type { Sheet } from "./sheets";
import type { Book, Held, Left, Saved, Trade } from "./types";

type Column = "symbol" | "name" | "isin" | "day" | "side" | "qty" | "price" | "value" | "status" | "segment";
const EXACT: Record<Column, string[]> = {
  symbol: ["symbol", "tradingsymbol", "scripsymbol", "stocksymbol", "nsesymbol", "ticker", "instrument", "symbolname", "scripid"],
  name: ["stockname", "companyname", "company", "scripname", "scrip", "scripcontract", "securityname", "security", "stock", "name", "nameofsecurity", "instrumentname", "securitydescription", "contract"],
  isin: ["isin", "isincode", "isinno", "isinnumber"],
  day: ["tradedate", "date", "executiondateandtime", "executiondate", "orderexecutiontime", "tradedateandtime", "tradedatetime", "transactiondate", "dateoftrade", "orderdate", "datetime", "txndate"],
  side: ["tradetype", "type", "buysell", "side", "transactiontype", "transaction", "action", "bs", "ordertype", "buyorsell", "txntype"],
  qty: ["quantity", "qty", "tradedqty", "tradedquantity", "tradeqty", "tradequantity", "executedqty", "executedquantity", "filledqty", "filledquantity", "shares", "noofshares", "units", "netqty", "netquantity", "totalquantity", "totalqty", "holdingquantity", "holdingqty", "holdings", "quantityavailable", "availablequantity", "availableqty", "freequantity", "balance"],
  price: ["price", "tradeprice", "tradedprice", "averageprice", "avgprice", "averagebuyprice", "avgbuyprice", "averagecost", "avgcost", "buyaverage", "buyavg", "averagecostprice", "avgcostprice", "costprice", "buyprice", "purchaseprice", "rate", "executedprice", "executionprice", "marketrate", "priceperunit", "priceperuit", "avgtradingprice", "averagerate", "avgrate", "unitcost", "avg", "average", "grossrate"],
  value: ["value", "amount", "tradevalue", "tradedvalue", "ordervalue", "totalvalue", "investedvalue", "investedamount", "invested", "buyvalue", "buyamount", "investment", "costvalue", "totalcost", "valueatcost", "holdingcost", "purchasevalue", "turnover"],
  status: ["orderstatus", "status", "tradestatus"],
  segment: ["segment", "exchangesegment", "instrumenttype", "producttype", "assetclass"],
};
const COLUMNS = Object.keys(EXACT) as Column[];
const squash = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

export function numberIn(raw: string | undefined): number {
  let s = (raw ?? "").replace(/[₹,\s]|rs\.?|inr/gi, "");
  const minus = /^\(.*\)$/.test(s) || /-$/.test(s);
  s = s.replace(/[()]|-$/g, "");
  return s && /^[+-]?\d*\.?\d+(e[+-]?\d+)?$/i.test(s) ? (minus ? -1 : 1) * Number(s) : NaN;
}

const MONTHS = "janfebmaraprmayjunjulaugsepoctnovdec";
/** The day as 2025-03-31. Day before month, as India writes it. */
export function dayIn(raw: string | undefined): string | null {
  const s = (raw ?? "").trim();
  const made = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const t = new Date(Date.UTC(y, m - 1, d));
    return y > 1990 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
  };
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return made(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{4}|\d{2})(?!\d)/.exec(s);
  // 03/31/2025 can only be the American order.
  if (m) return +m[2] > 12 && +m[1] <= 12 ? made(+m[3], +m[1], +m[2]) : made(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})(?:st|nd|rd|th)?[-/.\s]*([a-z]{3})[a-z]*[-/.,\s]*(\d{4}|\d{2})(?!\d)/i.exec(s);
  if (m) { const at = MONTHS.indexOf(m[2].toLowerCase()); return at % 3 ? null : made(+m[3], at / 3 + 1, +m[1]); }
  m = /^([a-z]{3})[a-z]*[\s-]+(\d{1,2}),?[\s-]+(\d{4})/i.exec(s);
  if (m) { const at = MONTHS.indexOf(m[1].toLowerCase()); return at % 3 ? null : made(+m[3], at / 3 + 1, +m[2]); }
  // Excel keeps a date as the number of days since 1900.
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 32_000 && +s < 73_000) return new Date(Math.round((Math.floor(+s) - 25_569) * 86_400_000)).toISOString().slice(0, 10);
  return null;
}
const sideIn = (raw: string | undefined): boolean | null => { const s = (raw ?? "").trim(); return /^(b|buy|bought|purchase|p)$/i.test(s) ? true : /^(s|sell|sold|sale)$/i.test(s) ? false : null; };

const shortName = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/\b(ltd|limited|the|co|company|corp|corporation|eq|equity|shares?)\b/g, " ").replace(/[^a-z0-9]/g, "");
export type Finder = (cells: { symbol?: string; name?: string; isin?: string }) => string | null;
/** Our symbol for whatever a file calls a company: its code, its symbol now or in the past, or its name. */
export function finderFor(book: Pick<Book, "stocks" | "isin" | "was">): Finder {
  const names = new Map<string, string | null>();
  for (const [s, x] of Object.entries(book.stocks)) { const k = shortName(x.n); if (k) names.set(k, names.has(k) ? null : s); }
  const bySymbol = (raw?: string) => {
    const s = (raw ?? "").toUpperCase().trim().replace(/^(NSE|BSE)[:\s-]/, "").replace(/\.(NS|BO|NSE|BSE)$/, "").replace(/[-\s](EQ|BE|BZ|SM|ST|A|B|T)$/, "").trim();
    return book.stocks[s] ? s : book.was[s] ?? null;
  };
  const byName = (raw?: string) => {
    const k = shortName(raw ?? "");
    if (k.length < 3) return null;
    const hit = names.get(k);
    if (hit !== undefined) return hit;
    if (k.length < 6) return null;
    const near = [...names].filter(([n, s]) => s && (n.startsWith(k) || (n.length >= 6 && k.startsWith(n))));
    return near.length === 1 ? near[0][1] : null;
  };
  return ({ symbol, name, isin }) => book.isin[(isin ?? "").toUpperCase().trim()] ?? bySymbol(symbol) ?? byName(name) ?? bySymbol(name) ?? byName(symbol);
}

type Heading = { at: number; col: Partial<Record<Column, number>>; /** Shares lent or pledged stand in columns of their own and are still yours. */ also: number[]; kind: "held" | "trades" };
const REASONS = { derivative: "a future or an option", fund: "a mutual fund", bond: "a bond", undone: "an order that did not go through", number: "no number of shares or price", day: "no date we can read", side: "does not say bought or sold", total: "a total, not a holding" };

function headingIn(sheet: Sheet): Heading | null {
  for (let at = 0; at < Math.min(sheet.length, 60); at++) {
    const cells = sheet[at].map(squash);
    if (cells.filter(Boolean).length < 3) continue;
    const col: Heading["col"] = {};
    for (const c of COLUMNS) { for (const alias of EXACT[c]) { const i = cells.indexOf(alias); if (i >= 0) { col[c] = i; break; } } }
    if (col.symbol === undefined && col.name === undefined && col.isin === undefined) continue;
    const below = sheet.slice(at + 1, at + 40).filter((r) => r.some(Boolean));
    // "Type" may say buy or sell, or something else altogether, so the rows decide.
    const sided = EXACT.side.map((a) => cells.indexOf(a)).filter((i) => i >= 0).find((i) => { const seen = below.map((r) => r[i]).filter(Boolean); return seen.length > 0 && seen.filter((v) => sideIn(v) !== null).length >= seen.length * 0.5; });
    if (sided === undefined) delete col.side; else col.side = sided;
    if (col.qty === undefined) { const i = cells.findIndex((c) => /(qty|quantity)/.test(c) && !/pledge|discrepan|longterm|sold|blocked|unsettled/.test(c)); if (i >= 0) col.qty = i; }
    if (col.price === undefined) { const i = cells.findIndex((c) => /(avg|average|cost|buy).*(price|cost|rate)|^(avg|average)/.test(c) && !/value|sell|current|ltp|close/.test(c)); if (i >= 0) col.price = i; }
    if (col.value === undefined) { const i = cells.findIndex((c) => /(invest|buy|cost).*(value|amount)/.test(c)); if (i >= 0) col.value = i; }
    if (col.qty === undefined || (col.price === undefined && col.value === undefined)) continue;
    const also = cells.flatMap((c, i) => (i !== col.qty && /quantity.*(pledged|discrepant)|(pledged|t1|unsettled).*(qty|quantity)/.test(squash(sheet[at][i].replace(/[()]/g, " "))) ? [i] : []));
    return { at, col, also, kind: col.day !== undefined && col.side !== undefined ? "trades" : "held" };
  }
  return null;
}

export type Read = { kind: "held" | "trades"; held: Held[]; trades: Trade[]; left: Left[] };

const isDerivative = (symbol: string, segment: string) => /^(fo|f&o|nfo|bfo|mcx|cds|ncdex|com|cd)$|deriv|future|option|commodity|currency/i.test(segment.trim()) || /\d.*(FUT|CE|PE)$/.test(symbol.toUpperCase().replace(/\s/g, "")) || /\b(FUT|CE|PE)\b.*\d|\d.*\b(CE|PE|FUT)\b/i.test(symbol);

/** The first table in the file that can be read, or null. */
export function readSheets(sheets: Sheet[], find: Finder): Read | null {
  for (const sheet of sheets) {
    const h = headingIn(sheet);
    if (!h) continue;
    const { col } = h, out: Read = { kind: h.kind, held: [], trades: [], left: [] };
    sheet.slice(h.at + 1).forEach((r, i) => {
      if (r.filter(Boolean).length < 2) return;
      const cell = (c: Column) => (col[c] === undefined ? "" : r[col[c]!] ?? ""), line = h.at + 2 + i;
      const what = (cell("symbol") || cell("name") || cell("isin")).trim();
      const leave = (why: string) => { out.left.push({ line, what: what.slice(0, 40) || "?", why }); };
      if (!what || /^(sub|grand|net|portfolio)?\s*total\b|^summary/i.test(what)) return;
      if (isDerivative(what, cell("segment"))) return leave(REASONS.derivative);
      if (/^mf$|mutual/i.test(cell("segment").trim()) || /^INF/i.test(cell("isin")) && !find({ isin: cell("isin"), symbol: cell("symbol") })) return leave(REASONS.fund);
      if (/reject|cancel|fail|pending|open/i.test(cell("status"))) return leave(REASONS.undone);
      const q = Math.abs(numberIn(cell("qty"))) + h.also.reduce((n, k) => n + (numberIn(r[k]) || 0), 0);
      let p = numberIn(cell("price"));
      if (!(p > 0)) p = Math.abs(numberIn(cell("value"))) / q;
      if (!(q > 0) || !(p > 0) || !Number.isFinite(p)) return leave(REASONS.number);
      const s = find({ symbol: cell("symbol"), name: cell("name"), isin: cell("isin") }) ?? what.toUpperCase().slice(0, 40);
      if (h.kind === "held") {
        const same = out.held.find((x) => x.s === s);
        // The same company in two accounts is one holding at the average of both.
        if (same) { same.a = (same.a * same.q + p * q) / (same.q + q); same.q += q; } else out.held.push({ s, q, a: p });
        return;
      }
      const day = dayIn(cell("day")), buy = sideIn(cell("side"));
      if (!day) return leave(REASONS.day);
      if (buy === null) return leave(REASONS.side);
      out.trades.push({ s, day, buy, q, p });
    });
    if (out.held.length || out.trades.length || out.left.length) return out;
  }
  return null;
}

/** Text pasted by hand: a broker's rows, or just "ITC, 100, 410" on each line. */
export function readPasted(sheet: Sheet, find: Finder): Read | null {
  const full = readSheets([sheet], find);
  if (full) return full;
  const out: Read = { kind: "held", held: [], trades: [], left: [] };
  sheet.forEach((raw, i) => {
    const r = raw.length === 1 ? raw[0].trim().split(/\s+(?=[\d₹])/) : raw;
    if (!r.some(Boolean)) return;
    const q = numberIn(r[1]), a = numberIn(r[2]);
    if (!(q > 0) || !(a > 0)) { out.left.push({ line: i + 1, what: (r[0] || "?").slice(0, 40), why: REASONS.number }); return; }
    const s = find({ symbol: r[0], name: r[0] }) ?? r[0].toUpperCase().slice(0, 40), same = out.held.find((x) => x.s === s);
    if (same) { same.a = (same.a * same.q + a * q) / (same.q + q); same.q += q; } else out.held.push({ s, q, a });
  });
  return out.held.length ? out : null;
}

const keyOf = (t: Trade) => `${t.s}|${t.day}|${t.buy ? 1 : 0}|${t.q}|${t.p}`;
/** Adds a file to what is kept. Trades already there are not counted again, however the dates overlap; a newer holdings file replaces the older. */
export function addRead(saved: Saved, read: Read, name: string, today: string): Saved {
  const base: Saved = saved.sample ? { v: 1, held: [], trades: [], files: [], left: [] } : saved;
  const left = [...base.left, ...read.left].slice(-200);
  if (read.kind === "held") return { v: 1, held: read.held, heldOn: today, trades: base.trades, left, files: [...base.files.filter((f) => f.kind !== "held"), { name, kind: "held", rows: read.held.length, day: today }] };
  const count = (list: Trade[]) => { const m = new Map<string, number>(); for (const t of list) m.set(keyOf(t), (m.get(keyOf(t)) ?? 0) + 1); return m; };
  const had = count(base.trades), extra: Trade[] = [];
  // Two equal trades on one day are real when one file lists both, and a repeat when two files list one each.
  for (const t of read.trades) { const k = keyOf(t), n = had.get(k) ?? 0; if (n > 0) had.set(k, n - 1); else extra.push(t); }
  const trades = [...base.trades, ...extra].sort((a, b) => a.day.localeCompare(b.day));
  return { ...base, v: 1, trades, left, files: [...base.files, { name, kind: "trades", rows: extra.length, day: today }] };
}
