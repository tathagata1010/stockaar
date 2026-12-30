// A calendar year of the market told by a hundred dots, in the same player as the company
// stories. Worked out from the prices we hold, so each sentence is a sum anyone can check.
import { shareOut, spread, type Ink } from "./dots";
import { riseOf, type FuturesFile } from "./futures";
import type { IndexFile } from "./index-days";
import { NSE_SYMBOLS } from "./nse-symbols";
import { seriesOf, sincePartingOf, type StockDays } from "./stock-days";
import { DOTS, type Scene } from "./story";

export type YearFilm = { year: number; /** The first and last session it covers. */ from: string; to: string; whole: boolean; companies: number; scenes: Scene[] };
const pct = (v: number) => `${Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}%`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" });
const signed = (v: number) => `${v > 0 ? "+" : "−"}${pct(v)}`;
const bare = (name: string) => name.replace(/^Nifty (India )?/, "");

/** Null when the prices held no longer reach back to the start of the year. */
export function yearFilm(year: number, stocks: StockDays, index: IndexFile, futures: FuturesFile): YearFilm | null {
  // NSE's file of shares comes hours before its file of indices. The film goes as far as both do.
  const last = [stocks.days.at(-1) ?? "", index.days.at(-1) ?? ""].sort()[0], upTo = last < `${year}-12-31` ? last : `${year}-12-31`;
  const start = stocks.days.findLastIndex((d) => d < `${year}-01-01`), end = stocks.days.findLastIndex((d) => d <= upTo);
  if (start < 0 || end - start < 40) return null;
  const from = stocks.days[start], to = stocks.days[end], whole = last >= `${year}-12-31`;
  const at = (slug: string, d: string) => index.rows[slug]?.d[index.days.indexOf(d)] ?? null;
  const days = index.days.filter((d) => d >= from && d <= to), closes = days.flatMap((d) => { const v = at("nifty-50", d); return v ? [{ d, v }] : []; });
  if (closes.length < 40) return null;
  const names = new Map(NSE_SYMBOLS.map((s) => [s.symbol, s.name]));
  const firms = NSE_SYMBOLS.flatMap(({ symbol }) => {
    const all = seriesOf(stocks, symbol), a = all[start]?.close, b = all.slice(0, end + 1).findLast((d) => d.close !== null)?.close;
    if (!a || !b || sincePartingOf(all.slice(start, end + 1))) return [];
    return [{ s: symbol, r: (b / a - 1) * 100, busy: all.slice(start, end + 1).reduce((x, d) => x + (d.traded ?? 0), 0), closes: all }];
  });
  if (firms.length < 200) return null;
  const scenes: Scene[] = [], began = closes[0].v, now = closes.at(-1)!.v, change = (now / began - 1) * 100, values = spread(closes.map((c) => c.v), DOTS), top = values.indexOf(Math.max(...values)), low = values.indexOf(Math.min(...values)), num = (v: number) => Math.round(v).toLocaleString("en-IN");
  const best = closes.reduce((a, b) => (b.v > a.v ? b : a)), worst = closes.reduce((a, b) => (b.v < a.v ? b : a));
  scenes.push({
    kind: "year", values, began: `${num(began)} as ${year} began`, marks: [{ i: top, text: num(values[top]) }, { i: low, text: num(values[low]) }],
    says: Math.abs(change) < 1 ? `The Nifty 50 ${whole ? "ended" : "is"} about where ${year} began` : `The Nifty 50 ${change > 0 ? "rose" : "fell"} ${pct(change)} in ${year}${whole ? "" : " so far"}`,
    note: `Its highest close was on ${day(best.d)} and its lowest on ${day(worst.d)}.`,
  });

  const up = shareOut([firms.filter((f) => f.r > 0).length, firms.filter((f) => f.r <= 0).length], DOTS), beat = Math.round((firms.filter((f) => f.r > change).length / firms.length) * 100);
  scenes.push({
    kind: "split", says: up[0] >= 50 ? `Of every 100 companies, ${up[0]} rose` : `Of every 100 companies, ${up[1]} fell`, note: `${beat} of every 100 did better than the Nifty 50. Counted over ${num(firms.length)} companies.`,
    parts: [{ n: up[0], big: String(up[0]), small: "Rose", ink: "up" as Ink }, { n: up[1], big: String(up[1]), small: "Fell", ink: "down" as Ink }].filter((p) => p.n > 0),
  });

  const steps: [string, number, number, Ink][] = [["Halved", -Infinity, -50, "down"], ["Down 20%+", -50, -20, "down"], ["Down", -20, 0, "down"], ["Up", 0, 20, "up"], ["Up 20%+", 20, 100, "up"], ["Doubled", 100, Infinity, "up"]];
  const found = steps.map(([, a, b]) => firms.filter((f) => f.r > a && f.r <= b).length), counts = shareOut(found, DOTS), doubled = found[5], halved = found[0];
  scenes.push({
    kind: "stacks", says: doubled || halved ? `${doubled} ${doubled === 1 ? "company" : "companies"} doubled, ${halved} halved` : "Nobody doubled and nobody halved", note: "The same hundred dots, by how far each company moved.",
    stacks: steps.map(([label, , , ink], i) => ({ label, value: String(counts[i]), n: counts[i], loss: false, ink })),
  });

  const sectors = Object.entries(index.rows).flatMap(([slug, r]) => { const a = at(slug, from), b = at(slug, to); return r.g === "Sectors" && a && b ? [{ name: bare(r.n), r: (b / a - 1) * 100 }] : []; }).sort((a, b) => b.r - a.r);
  if (sectors.length >= 6) {
    const shown = [...sectors.slice(0, 3), ...sectors.slice(-2)];
    scenes.push({
      kind: "stacks", says: `${sectors[0].name} did best, ${sectors.at(-1)!.name} worst`, note: "What ₹100 in five of the sector indices became. Each dot is ₹5.",
      stacks: shown.map((s) => ({ label: s.name, value: `₹${Math.round(100 + s.r)}`, n: Math.max(1, Math.round((100 + s.r) / 5)), loss: false, ink: (s.r > 0 ? "up" : "down") as Ink })),
    });
  }

  const moves = closes.slice(1).map((c, i) => ({ d: c.d, r: (c.v / closes[i].v - 1) * 100 })), wild = moves.reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a)), k = stocks.days.indexOf(wild.d);
  const that = k > 0 ? firms.flatMap((f) => { const a = f.closes[k - 1]?.close, b = f.closes[k]?.close; return a && b ? [b / a - 1] : []; }) : [];
  if (that.length > 200) {
    const n = shareOut([that.filter((r) => r > 0).length, that.filter((r) => r <= 0).length], DOTS);
    scenes.push({
      kind: "split", says: `The wildest day was ${day(wild.d)}: the Nifty ${wild.r > 0 ? "rose" : "fell"} ${pct(wild.r)}`, note: `That day ${wild.r > 0 ? n[0] : n[1]} of every 100 companies ${wild.r > 0 ? "rose" : "fell"}. On a usual day the Nifty moved ${pct(moves.map((m) => Math.abs(m.r)).sort((a, b) => a - b)[Math.floor(moves.length / 2)])}.`,
      parts: [{ n: n[0], big: String(n[0]), small: "Rose that day", ink: "up" as Ink }, { n: n[1], big: String(n[1]), small: "Fell that day", ink: "down" as Ink }].filter((p) => p.n > 0),
    });
  }

  const bets = futures.people.days.flatMap((d, i) => (d > from && d <= to ? [riseOf(futures.people.d.fii[i])] : []));
  if (bets.length > 40) {
    const rise = Math.round(bets.reduce((a, b) => a + b, 0) / bets.length), leaning = bets.filter((b) => b < 50).length, lean = rise < 50 ? "fall" : "rise", days = rise < 50 ? leaning : bets.length - leaning;
    scenes.push({
      kind: "split", says: `Foreign funds kept ${Math.max(rise, 100 - rise)} of every 100 index bets on a ${lean}`, note: `That is the average day. They leaned that way on ${days === bets.length ? "every single day" : `${days} of ${bets.length} days`}. Some of these bets protect shares they own.`,
      parts: [{ n: 100 - rise, big: String(100 - rise), small: "Bets on a fall", ink: "down" as Ink }, { n: rise, big: String(rise), small: "Bets on a rise", ink: "up" as Ink }].filter((p) => p.n > 0),
    });
  }

  // The most traded, so that the names are ones people know.
  const known = [...firms].sort((a, b) => b.busy - a.busy).slice(0, 200).sort((a, b) => b.r - a.r), list = (rows: typeof known, ink: Ink) => { const most = Math.max(...rows.map((r) => Math.abs(r.r))); return rows.map((r) => ({ symbol: r.s, name: names.get(r.s) ?? r.s, value: signed(r.r), n: Math.max(1, Math.round((Math.abs(r.r) / most) * 40)), ink })); };
  scenes.push({ kind: "list", says: "The five that rose most", note: "Among the 200 companies that traded the most money.", rows: list(known.slice(0, 5), "up") });
  scenes.push({ kind: "list", says: "The five that fell most", note: "A company that fell far is not cheap for that reason alone.", rows: list(known.slice(-5).reverse(), "down") });
  return { year, from, to, whole, companies: firms.length, scenes };
}
