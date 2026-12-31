// The same companies, asked one question after another. Each question sorts them into columns and
// comes with the answer in words, counted from the very same rows. Only arithmetic here;
// components/anim/Regroup.tsx draws it and lets the dots fly from one answer to the next.
import { isTradingDay } from "./constants";
import type { Announcement, AnnouncementKind } from "./announcements";
import type { Ink } from "./dots";
import type { ScanRow } from "./scans";

export type Column = { label: string; ink: Ink; /** 0 to 1: weaker for a milder kind of the same thing. */ a?: number };
export type Question = { id: string; /** On the button. */ label: string; /** The answer. */ says: string; columns: Column[] };
export type Member = {
  s: string; n: string;
  /** Its column under each question. -1: no figure, so it is left out of that one. */
  k: number[];
  /** What is said beside its name under each question. */
  v: string[];
  /** Where it leads, when that is not its stock page. Null: nowhere. */
  href?: string | null;
};
export type Grouped = { questions: Question[]; rows: Member[] };

type Band = Column & { to: number };
const put = (v: number | null | undefined, bands: Band[]) => (v === null || v === undefined || !Number.isFinite(v) ? -1 : bands.findIndex((b) => v <= b.to));
const bare = (bands: Band[]): Column[] => bands.map(({ label, ink, a }) => ({ label, ink, ...(a ? { a } : {}) }));
export const signed = (v: number, digits = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(digits)}%`;
export const middleOf = (list: number[]): number => { const l = [...list].sort((a, b) => a - b), m = l.length >> 1; return l.length ? (l.length % 2 ? l[m] : (l[m - 1] + l[m]) / 2) : 0; };
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : more}`;
/** Two milder steps each way, the furthest in full colour. */
const moves = (near: number, far: number): Band[] => [
  { label: `Down ${far}% or more`, to: -far, ink: "down" }, { label: `Down ${near} to ${far}%`, to: -near, ink: "down", a: 0.75 }, { label: `Down up to ${near}%`, to: 0, ink: "down", a: 0.5 },
  { label: `Up to ${near}%`, to: near, ink: "up", a: 0.5 }, { label: `Up ${near} to ${far}%`, to: far, ink: "up", a: 0.75 }, { label: `Up ${far}% or more`, to: Infinity, ink: "up" },
];
const bySize = (a: ScanRow, b: ScanRow) => (b.mc ?? 0) - (a.mc ?? 0);
const real = (list: (number | null)[]) => list.filter((v): v is number => v !== null && Number.isFinite(v));

/* ---------- Movers ---------- */

/** A day, a month and a year of the same companies: who moved with the day and who has been moving all along. */
export function moversOf(all: ScanRow[]): Grouped {
  // An unadjusted split looks like a fall of half in a day.
  const day = (r: ScanRow) => (r.d !== null && Math.abs(r.d) <= 45 ? r.d : null);
  const rows = [...all].sort(bySize), spans: { id: string; label: string; of: (r: ScanRow) => number | null; bands: Band[]; says: (v: number[]) => string }[] = [
    { id: "day", label: "Day", of: day, bands: moves(2, 5), says: (v) => { const up = v.filter((x) => x > 0).length, mid = middleOf(v); return `${up} of ${v.length} companies rose. The one in the middle ${Math.abs(mid) < 0.05 ? "hardly moved" : `${mid > 0 ? "rose" : "fell"} ${Math.abs(mid).toFixed(1)}%`}.`; } },
    { id: "month", label: "Month", of: (r) => r.r1m, bands: moves(10, 20), says: (v) => `Over a month ${v.filter((x) => x > 0).length} are up. ${many(v.filter((x) => x > 20).length, "has", "have")} gained more than 20%, and ${v.filter((x) => x <= -20).length} lost that much.` },
    { id: "year", label: "Year", of: (r) => r.r1y, bands: moves(20, 50), says: (v) => `Over a year ${v.filter((x) => x > 0).length} are up. ${many(v.filter((x) => x > 50).length, "has", "have")} gained more than 50%, and ${v.filter((x) => x <= -50).length} lost that much.` },
  ];
  return {
    questions: spans.map((q) => ({ id: q.id, label: q.label, says: q.says(real(rows.map(q.of))), columns: bare(q.bands) })),
    rows: rows.map((r) => ({ s: r.s, n: r.n, k: spans.map((q) => put(q.of(r), q.bands)), v: spans.map((q) => { const v = q.of(r); return v === null ? "" : signed(v); }) })),
  };
}

/* ---------- Every company ---------- */

const LAKH_CR = 1e12, CR = 1e7;
const cap = (v: number) => (v >= LAKH_CR ? `₹${(v / LAKH_CR).toFixed(1)} lakh crore` : `₹${Math.round(v / CR).toLocaleString("en-IN")} crore`);
const rupees = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: v < 100 ? 2 : 0 })}`;

/** How big, in which business and at what price: and why the price of one share says nothing about size. */
export function companiesOf(all: ScanRow[]): Grouped | null {
  const rows = all.filter((r) => r.mc && r.p).sort(bySize);
  if (rows.length < 100) return null;
  const sizes: Band[] = [{ label: "Under ₹10,000 cr", to: 1e4 * CR, ink: "d1", a: 0.4 }, { label: "₹10,000 to 25,000 cr", to: 2.5e4 * CR, ink: "d1", a: 0.6 }, { label: "₹25,000 cr to 1 lakh cr", to: LAKH_CR, ink: "d1", a: 0.8 }, { label: "Over ₹1 lakh cr", to: Infinity, ink: "d1" }];
  const prices: Band[] = [{ label: "Under ₹100", to: 100, ink: "d3", a: 0.4 }, { label: "₹100 to 500", to: 500, ink: "d3", a: 0.55 }, { label: "₹500 to 1,000", to: 1000, ink: "d3", a: 0.7 }, { label: "₹1,000 to 5,000", to: 5000, ink: "d3", a: 0.85 }, { label: "Over ₹5,000", to: Infinity, ink: "d3" }];
  const worth = rows.reduce((t, r) => t + r.mc!, 0), top = Math.round((rows.slice(0, 50).reduce((t, r) => t + r.mc!, 0) / worth) * 100);
  const sectors = [...rows.reduce((m, r) => m.set(r.sec, (m.get(r.sec) ?? 0) + 1), new Map<string, number>())].filter(([s]) => s !== "Other").sort((a, b) => b[1] - a[1]), shown = sectors.slice(0, 6).map(([s]) => s);
  // The dearest share, beside a much larger company whose share costs a few hundred rupees.
  const dear = rows.reduce((a, b) => (b.p! > a.p! ? b : a)), giant = rows.find((r) => r.p! < 500), times = giant ? giant.mc! / dear.mc! : 0;
  return {
    questions: [
      { id: "size", label: "Size", says: `The 50 largest are worth ${top}% of all ${rows.length} put together.`, columns: bare(sizes) },
      { id: "business", label: "Business", says: `${sectors[0][0]} has the most companies, ${sectors[0][1]}, then ${sectors[1][0]} with ${sectors[1][1]}.`, columns: [...shown.map((s): Column => ({ label: s, ink: "d2" })), { label: "All others", ink: "soft" }] },
      { id: "price", label: "Price", says: times >= 1.5 ? `One share of ${dear.n} costs ${rupees(dear.p!)} and one of ${giant!.n} ${rupees(giant!.p!)}, yet ${giant!.n} is worth ${times >= 10 ? Math.round(times) : times.toFixed(1)} times as much.` : `The dearest share, ${dear.n}, costs ${rupees(dear.p!)}. That says nothing about how large it is.`, columns: bare(prices) },
    ],
    rows: rows.map((r) => ({ s: r.s, n: r.n, k: [put(r.mc, sizes), shown.includes(r.sec) ? shown.indexOf(r.sec) : shown.length, put(r.p, prices)], v: [cap(r.mc!), r.sec, rupees(r.p!)] })),
  };
}

/* ---------- Scan Match ---------- */

const MANY = 12;
/** How many scans each stock passes, and how many warnings came with them. */
export function matchesOf(all: ScanRow[]): Grouped {
  const rows = [...all].sort(bySize), passes: Band[] = [{ label: "None", to: 0, ink: "soft" }, { label: "1 to 3", to: 3, ink: "d1", a: 0.4 }, { label: "4 to 7", to: 7, ink: "d1", a: 0.6 }, { label: `8 to ${MANY - 1}`, to: MANY - 1, ink: "d1", a: 0.8 }, { label: `${MANY} or more`, to: Infinity, ink: "d1" }];
  const cautions: Band[] = [{ label: "No caution", to: 0, ink: "soft" }, { label: "One", to: 1, ink: "warn", a: 0.45 }, { label: "Two", to: 2, ink: "warn", a: 0.7 }, { label: "Three or more", to: Infinity, ink: "warn" }];
  const strong = rows.filter((r) => r.m >= MANY), clean = strong.filter((r) => r.c === 0).length;
  return {
    questions: [
      { id: "passed", label: "Scans passed", says: `${many(strong.length, "stock passes", "stocks pass")} ${MANY} scans or more. ${many(rows.filter((r) => r.m === 0).length, "passes", "pass")} none at all.`, columns: bare(passes) },
      { id: "cautions", label: "Cautions", says: strong.length ? `Of the ${strong.length} that pass the most scans, ${clean === strong.length ? "none raises a caution" : `${strong.length - clean} also ${strong.length - clean === 1 ? "raises" : "raise"} a caution`}.` : `${many(rows.filter((r) => r.c > 0).length, "stock raises", "stocks raise")} at least one caution.`, columns: bare(cautions) },
    ],
    rows: rows.map((r) => ({ s: r.s, n: r.n, k: [put(r.m, passes), put(r.c, cautions)], v: [many(r.m, "scan"), r.c ? many(r.c, "caution") : "no caution"], href: `/scans/match?symbol=${encodeURIComponent(r.s)}` })),
  };
}

/* ---------- Indices ---------- */

export type IndexReturn = { n: string; href: string; w1: number | null; m1: number | null; y1: number | null };
export function indicesOf(all: IndexReturn[]): Grouped {
  const spans: { id: "w1" | "m1" | "y1"; label: string; when: string; bands: Band[] }[] = [{ id: "w1", label: "Week", when: "Over a week", bands: moves(1, 3) }, { id: "m1", label: "Month", when: "Over a month", bands: moves(3, 6) }, { id: "y1", label: "Year", when: "Over a year", bands: moves(10, 20) }];
  const short = (n: string) => n.replace(/^Nifty (India )?(?=[A-Z])/, "");
  return {
    questions: spans.map((q) => {
      const have = all.filter((r) => r[q.id] !== null).sort((a, b) => b[q.id]! - a[q.id]!), best = have[0], worst = have.at(-1);
      return { id: q.id, label: q.label, says: best && worst ? `${q.when} ${have.filter((r) => r[q.id]! > 0).length} of ${have.length} are up. ${short(best.n)} did best, ${signed(best[q.id]!)}, and ${short(worst.n)} worst, ${signed(worst[q.id]!)}.` : "", columns: bare(q.bands) };
    }),
    rows: [...all].sort((a, b) => (b.y1 ?? -999) - (a.y1 ?? -999)).map((r) => ({ s: "", n: r.n, href: r.href, k: spans.map((q) => put(r[q.id], q.bands)), v: spans.map((q) => (r[q.id] === null ? "" : signed(r[q.id]!))) })),
  };
}

/* ---------- Announcements ---------- */

const IST = 330 * 60_000, MIN = 60_000;
/** Which part of the day a filing came in. The market trades 9:15 to 3:30 on a trading day. */
export function partOfDay(at: string): number {
  const t = new Date(Date.parse(at) + IST), m = Math.floor((t.getTime() % 86_400_000) / MIN);
  if (!isTradingDay(Date.parse(at))) return 4;
  return m < 9 * 60 + 15 ? 0 : m < 15 * 60 + 30 ? 1 : m < 19 * 60 ? 2 : 3;
}
/** Trouble is mostly small: a tax order or a court notice has to be reported whatever its size. */
const WORDS: Record<AnnouncementKind, string> = { results: "about results", orders: "orders won", growth: "about new plants, products or partners", payout: "about dividends, bonuses, splits or buybacks", deals: "about buying or selling a business", money: "about raising money", people: "changes at the top", trouble: "tax orders, court cases, fines or stoppages" };
export function filingsOf(items: Announcement[], kinds: { id: AnnouncementKind; label: string }[], covered: ReadonlySet<string>): Grouped {
  const short: Partial<Record<AnnouncementKind, string>> = { orders: "Orders", growth: "Growth", payout: "Payout", deals: "Deals", money: "Funds", people: "Leaders" }, there = kinds.filter((k) => items.some((i) => i.kind === k.id));
  const parts: Column[] = [{ label: "Before it opens", ink: "d3" }, { label: "While it trades", ink: "d1" }, { label: "3:30 to 7 pm", ink: "d4", a: 0.6 }, { label: "After 7 pm", ink: "d4" }, { label: "On a day off", ink: "soft" }];
  const part = items.map((i) => partOfDay(i.at)), late = Math.round((part.filter((p) => p !== 1).length / Math.max(1, items.length)) * 100);
  const count = (id: AnnouncementKind) => items.filter((i) => i.kind === id).length, most = there.reduce((a, b) => (count(b.id) > count(a.id) ? b : a), there[0]), bad = count("trouble"), level = there.filter((k) => count(k.id) === count(most.id)).length > 1;
  return {
    questions: [
      { id: "kind", label: "About what", says: `${count(most.id)} of ${items.length} are ${WORDS[most.id]}${level ? "" : ", more than any other kind"}.${bad > 1 && most.id !== "trouble" ? ` ${bad === count(most.id) ? "As many" : bad} are ${WORDS.trouble}.` : ""}`, columns: there.map((k) => ({ label: short[k.id] ?? k.label, ink: k.id === "trouble" ? "warn" : "d1" })) },
      { id: "hour", label: "When", says: `${late} of every 100 arrived while the market was shut, when nobody could trade on them.`, columns: parts },
    ],
    rows: items.map((a, i) => ({ s: a.symbol, n: a.company, k: [there.findIndex((k) => k.id === a.kind), part[i]], v: [a.text.length > 90 ? `${a.text.slice(0, 88).trimEnd()}…` : a.text, new Date(a.at).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })], href: covered.has(a.symbol) ? undefined : null })),
  };
}

/* ---------- The portfolio doctor, before anything is added ---------- */

/** What a check finds, shown on a made-up basket: ₹100 in six companies that turn out to be one large bet. */
export function exampleBasket(): Grouped {
  const held = [["HDFCBANK", "HDFC Bank", 34, "Banks"], ["ICICIBANK", "ICICI Bank", 22, "Banks"], ["TCS", "TCS", 16, "IT"], ["ITC", "ITC", 12, "FMCG"], ["TITAN", "Titan", 9, "Retail"], ["SUNPHARMA", "Sun Pharma", 7, "Pharma"]] as const;
  const kinds = [...new Set(held.map((x) => x[3]))], sum = (kind: string) => held.reduce((s, x) => s + (x[3] === kind ? x[2] : 0), 0), top = kinds[0], fell = Math.round(sum(top) / 5);
  let gone = fell;
  const rows = held.flatMap(([s, n, share, kind], k): Member[] => Array.from({ length: share }, () => {
    const lost = kind === top && gone-- > 0;
    return { s, n, k: [k, kinds.indexOf(kind), lost ? 1 : 0], v: [`₹${share} of every ₹100`, `${kind}: ₹${sum(kind)} of every ₹100`, lost ? "This rupee would be gone" : "This rupee stays"], href: `/stock/${s}` };
  }));
  return {
    questions: [
      { id: "company", label: "Company", says: `${held.length} companies look well spread. The largest, ${held[0][1]}, is ₹${held[0][2]} of every ₹100.`, columns: held.map((x) => ({ label: x[1], ink: "d1" })) },
      { id: "business", label: "Business", says: `But ₹${sum(top)} of every ₹100 is in ${top.toLowerCase()}, so it is closer to one bet than to ${held.length}.`, columns: kinds.map((k) => ({ label: k, ink: k === top ? "warn" : "d1" })) },
      { id: "fall", label: "Bad month", says: `If ${top.toLowerCase()} fell by a fifth and nothing else moved, ₹${fell} of the ₹100 would be gone.`, columns: [{ label: "Stays", ink: "d1" }, { label: "Gone", ink: "down" }] },
    ], rows,
  };
}
