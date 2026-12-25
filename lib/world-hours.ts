// Which markets there are, and when each is open on India's clock. Only arithmetic, so the page can use it too.
export type Market = { id: string; feed: string; name: string; place: string; zone: string; /** Local hours, as minutes from midnight. */ open: number; close: number };
const at = (h: number, m = 0) => h * 60 + m;
export const MARKETS: Market[] = [
  { id: "sydney", feed: "^AXJO", name: "ASX 200", place: "Australia", zone: "Australia/Sydney", open: at(10), close: at(16) },
  { id: "tokyo", feed: "^N225", name: "Nikkei 225", place: "Japan", zone: "Asia/Tokyo", open: at(9), close: at(15, 30) },
  { id: "seoul", feed: "^KS11", name: "KOSPI", place: "South Korea", zone: "Asia/Seoul", open: at(9), close: at(15, 30) },
  { id: "taipei", feed: "^TWII", name: "TAIEX", place: "Taiwan", zone: "Asia/Taipei", open: at(9), close: at(13, 30) },
  { id: "singapore", feed: "^STI", name: "Straits Times", place: "Singapore", zone: "Asia/Singapore", open: at(9), close: at(17) },
  { id: "shanghai", feed: "000001.SS", name: "Shanghai Composite", place: "China", zone: "Asia/Shanghai", open: at(9, 30), close: at(15) },
  { id: "hongkong", feed: "^HSI", name: "Hang Seng", place: "Hong Kong", zone: "Asia/Hong_Kong", open: at(9, 30), close: at(16) },
  { id: "india", feed: "^NSEI", name: "Nifty 50", place: "India", zone: "Asia/Kolkata", open: at(9, 15), close: at(15, 30) },
  { id: "frankfurt", feed: "^GDAXI", name: "DAX", place: "Germany", zone: "Europe/Berlin", open: at(9), close: at(17, 30) },
  { id: "paris", feed: "^FCHI", name: "CAC 40", place: "France", zone: "Europe/Paris", open: at(9), close: at(17, 30) },
  { id: "london", feed: "^FTSE", name: "FTSE 100", place: "Britain", zone: "Europe/London", open: at(8), close: at(16, 30) },
  { id: "saopaulo", feed: "^BVSP", name: "Bovespa", place: "Brazil", zone: "America/Sao_Paulo", open: at(10), close: at(17) },
  { id: "newyork", feed: "^GSPC", name: "S&P 500", place: "United States", zone: "America/New_York", open: at(9, 30), close: at(16) },
];

/** How far a place's clock is ahead of India's, in minutes, on a given day. Summer time moves it. */
export function aheadOfIndia(zone: string, t: number): number {
  const read = (z: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: z, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(t).map((x) => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 60_000; };
  return read(zone) - read("Asia/Kolkata");
}
/** The picture's day runs from 3 in the morning in India, before the first market opens. */
export const DAY_STARTS = at(3), DAY = 24 * 60;
/** Opening and closing as minutes into the picture's day. */
export function hoursOf(m: Market, t: number): { from: number; to: number } {
  const from = (((m.open - aheadOfIndia(m.zone, t) - DAY_STARTS) % DAY) + DAY) % DAY;
  return { from, to: from + (m.close - m.open) };
}

export type WorldRow = { id: string; name: string; place: string; from: number; to: number; /** The last session, percent, and a year. */ d: number; y: number | null; /** When it last traded. */ on: number; open: boolean };
type Quote = Record<string, unknown>;
export function readWorld(rows: Quote[], now: number): WorldRow[] {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  return MARKETS.flatMap((m) => {
    const q = rows.find((r) => r.symbol === m.feed), d = n(q?.regularMarketChangePercent), on = n(q?.regularMarketTime);
    return q && d !== null && on !== null ? [{ id: m.id, name: m.name, place: m.place, ...hoursOf(m, now), d: Math.round(d * 100) / 100, y: n(q.fiftyTwoWeekChangePercent), on: on * 1000, open: q.marketState === "REGULAR" }] : [];
  }).sort((a, b) => a.from - b.from);
}
