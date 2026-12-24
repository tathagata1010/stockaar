// World prices that decide what many Indian companies pay or earn, and which companies
// those are. Links go through NSE's industry classification; a company is named or left out
// by hand only where its industry says too little about what it buys or sells.
// Changes are in rupees: a company here pays for the barrel and for the dollar.
import { cache } from "react";
import industries from "./industries.json";
import { NSE_SYMBOLS } from "./nse-symbols";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";
import { yahooFetch } from "./yahoo/client";

type Side = { who: string; why: string; industries?: string[]; symbols?: string[]; /** In the industry, but the reason does not fit them. */ except?: string[] };
export type Material = { id: string; name: string; feed: string; unit: string; /** Paid by. A rise adds to their costs. */ buyers: Side[]; /** Earned by. A rise adds to their income. */ sellers: Side[]; note?: string };

export const MATERIALS: Material[] = [
  { id: "crude-oil", name: "Crude oil", feed: "BZ=F", unit: "$ a barrel (Brent)",
    buyers: [{ who: "Airlines", why: "Fuel is their largest cost", industries: ["Airline"] }, { who: "Paint makers", why: "Solvents and resins come from oil", industries: ["Paints"] }, { who: "Tyre makers", why: "Synthetic rubber and carbon black come from oil", industries: ["Tyres & Rubber Products"] }, { who: "Plastic goods makers", why: "Plastics are made from oil and gas", industries: ["Plastic Products - Consumer", "Plastic Products - Industrial"] }],
    sellers: [{ who: "Oil producers", why: "They sell the oil they pump", industries: ["Oil Exploration & Production"] }],
    note: "Refiners are left out: they buy crude and sell fuel, so what counts for them is the gap between the two." },
  { id: "us-dollar", name: "US dollar", feed: "INR=X", unit: "₹ a dollar",
    buyers: [{ who: "Airlines", why: "Aircraft leases and fuel are paid in dollars", industries: ["Airline"] }],
    sellers: [{ who: "IT services", why: "Most of their clients pay in dollars", industries: ["Computers - Software & Consulting"] }],
    note: "Many exporters fix their rate months ahead, so a change takes time to show." },
  { id: "gold", name: "Gold", feed: "GC=F", unit: "$ an ounce",
    buyers: [{ who: "Jewellers", why: "Gold is most of what they buy", industries: ["Gems, Jewellery And Watches"], except: ["ETHOSLTD", "VAIBHAVGBL"] }],
    sellers: [{ who: "Gold lenders", why: "Dearer gold lets them lend more on the same jewellery", symbols: ["MUTHOOTFIN", "MANAPPURAM"] }],
    note: "Import duty comes on top of the world price. Jewellers gain on stock they already hold, but sell fewer pieces." },
  { id: "silver", name: "Silver", feed: "SI=F", unit: "$ an ounce", buyers: [], sellers: [{ who: "Hindustan Zinc", why: "Silver comes out of the same ore as its zinc", symbols: ["HINDZINC"] }] },
  { id: "copper", name: "Copper", feed: "HG=F", unit: "$ a pound",
    buyers: [{ who: "Cable makers", why: "Copper is most of a cable's cost", industries: ["Cables - Electricals"] }],
    sellers: [{ who: "Copper miners", why: "They sell the metal", industries: ["Copper"] }] },
  { id: "aluminium", name: "Aluminium", feed: "ALI=F", unit: "$ a tonne", buyers: [{ who: "Cable makers", why: "Power cables use aluminium", industries: ["Cables - Electricals"] }], sellers: [{ who: "Aluminium makers", why: "They sell the metal", industries: ["Aluminium"], symbols: ["VEDL"] }] },
  { id: "palm-oil", name: "Palm oil", feed: "CPO=F", unit: "$ a tonne",
    buyers: [{ who: "Soap makers", why: "Soap is made from palm oil", symbols: ["HINDUNILVR", "GODREJCP", "JYOTHYLAB"] }, { who: "Packaged food makers", why: "Biscuits and snacks are baked and fried in it", industries: ["Packaged Foods"] }], sellers: [] },
  { id: "cotton", name: "Cotton", feed: "CT=F", unit: "US cents a pound",
    buyers: [{ who: "Clothing and textile makers", why: "Cotton is their main raw material", industries: ["Garments & Apparels", "Other Textile Products"] }], sellers: [],
    note: "Indian cotton follows the world price loosely." },
  { id: "sugar", name: "Sugar", feed: "SB=F", unit: "US cents a pound", buyers: [], sellers: [{ who: "Sugar mills", why: "They sell sugar", industries: ["Sugar"] }],
    note: "India limits sugar exports, so prices here can move differently." },
];

const INDUSTRY = industries as Record<string, { basic: string }>;
const NAMES = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e.name]));
export const companiesOf = (side: Side): { symbol: string; name: string }[] =>
  NSE_SYMBOLS.filter((e) => !side.except?.includes(e.symbol) && (side.symbols?.includes(e.symbol) || side.industries?.includes(INDUSTRY[e.symbol]?.basic))).map((e) => ({ symbol: e.symbol, name: NAMES.get(e.symbol)! }));

export type MaterialPrice = { id: string; last: number; /** Change in rupees, %. */ m1: number; m3: number; y1: number; spark: number[]; at: number };
type Point = { t: number; p: number };

/** `days` back from the latest point, the last price on or before that day. */
const before = (points: Point[], days: number): number | null => {
  const want = points[points.length - 1].t - days * 86_400_000;
  const at = points.findLast((x) => x.t <= want);
  // A series that starts later than that has no answer. Four days cover a long weekend.
  return at && want - at.t < 5 * 86_400_000 ? at.p : null;
};

/** Pure, so it can be tested. `dollar` is null for the dollar itself. */
export function measure(id: string, points: Point[], dollar: Point[] | null): MaterialPrice | null {
  if (points.length < 60 || (dollar && dollar.length < 60)) return null;
  // Each day's price at that day's rate, so the line and the changes tell the same story.
  const rupees = dollar ? points.flatMap(({ t, p }) => { const rate = dollar.findLast((d) => d.t <= t + 86_400_000); return rate ? [{ t, p: p * rate.p }] : []; }) : points;
  if (rupees.length < 60) return null;
  const last = rupees[rupees.length - 1];
  const change = (days: number): number | null => { const was = before(rupees, days); return was ? (last.p / was - 1) * 100 : null; };
  // The feed gives a year to the day, which can start just after the day we need.
  const [m1, m3, y1] = [change(30), change(91), change(360)];
  if (m1 === null || m3 === null || y1 === null) return null;
  const step = (rupees.length - 1) / 39;
  return { id, last: points[points.length - 1].p, m1, m3, y1, at: last.t, spark: Array.from({ length: 40 }, (_, i) => Number(rupees[Math.round(i * step)].p.toPrecision(5))) };
}

async function series(feed: string): Promise<Point[]> {
  const res = await yahooFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(feed)}?range=1y&interval=1d`).catch(() => null);
  if (!res?.ok) return [];
  const r = ((await res.json().catch(() => null)) as { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } } | null)?.chart?.result?.[0];
  const close = r?.indicators?.quote?.[0]?.close ?? [];
  return (r?.timestamp ?? []).flatMap((t, i) => (typeof close[i] === "number" && close[i]! > 0 ? [{ t: t * 1000, p: close[i]! }] : []));
}

const KEY = "materials:v2";
const FRESH_MS = 6 * 3_600_000;
type Held = { builtAt: number; prices: MaterialPrice[] };
const shared = globalThis as typeof globalThis & { __stockaarMaterials?: Promise<MaterialPrice[]> | null };

async function build(held: Held | null): Promise<MaterialPrice[]> {
  const all = await Promise.all(MATERIALS.map((m) => series(m.feed)));
  const dollar = all[MATERIALS.findIndex((m) => m.id === "us-dollar")];
  // One that does not load keeps its last figure for a day or so, never a blank.
  const prices = MATERIALS.flatMap((m, i) => measure(m.id, all[i], m.id === "us-dollar" ? null : dollar) ?? held?.prices.find((p) => p.id === m.id) ?? []);
  if (prices.length) await saveSnapshot<Held>(KEY, { builtAt: Date.now(), prices }, 7 * 86_400);
  return prices;
}

export const getMaterials = cache(async (): Promise<MaterialPrice[]> => {
  const held = await loadSnapshot<Held>(KEY, 3600).catch(() => null);
  if (held && Date.now() - held.builtAt < FRESH_MS) return held.prices;
  const next = (shared.__stockaarMaterials ??= build(held).finally(() => { shared.__stockaarMaterials = null; }));
  // An older set is good enough to answer with while a new one loads.
  if (held) { next.catch(() => {}); return held.prices; }
  return next.catch(() => []);
});

export type MaterialLink = { material: Material; price: MaterialPrice; pays: boolean; who: string; why: string };
/** The materials that matter to one company, the ones that moved most first. */
export function materialsFor(symbol: string, prices: MaterialPrice[]): MaterialLink[] {
  return MATERIALS.flatMap((material) => {
    const price = prices.find((p) => p.id === material.id);
    if (!price) return [];
    return ([["buyers", true], ["sellers", false]] as const).flatMap(([key, pays]) => material[key].filter((s) => companiesOf(s).some((c) => c.symbol === symbol)).map(({ who, why }) => ({ material, price, pays, who, why })));
  }).sort((a, b) => Math.abs(b.price.m3) - Math.abs(a.price.m3));
}

const upDown = (v: number) => (Math.abs(v) < 1 ? "is about level" : `is ${v > 0 ? "up" : "down"} ${Math.round(Math.abs(v))}%`);
export const moveWords = (p: MaterialPrice) => `${upDown(p.m3)} in three months`;
/** What a move means for a side, without guessing how much of it reaches the profit. */
export function effectWords(pays: boolean, m3: number): string {
  if (Math.abs(m3) < 5) return "Little change to their costs or income.";
  return pays ? (m3 > 0 ? "Adds to their costs." : "Lowers their costs.") : m3 > 0 ? "Adds to what they earn." : "Takes away from what they earn.";
}
