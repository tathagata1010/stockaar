// Everything a day's posts are written from, reduced to plain numbers and words.
// It can be saved, compared and replayed in tests, and nothing here calls a network.

export type IndexMove = { name: string; slug: string; price: number; changePct: number };
export type Mover = { symbol: string; name: string; sector: string; changePct: number; price: number | null; mcap: number | null };
export type RecordFacts = { beat: number; median: number; n: number; low: number; high: number };

export type ScanSummary = {
  id: string;
  name: string;
  group: string;
  finds: string;
  rule: string;
  count: number;
  /** Stocks on the list now that were not on it a week ago. Null when the scan has no weekly history. */
  fresh: number | null;
  /** The largest companies on the list. */
  names: { symbol: string; name: string }[];
  record: RecordFacts | null;
};

export type OutlookChange = { text: string; words: string | null; before: string | null };
export type CallSummary = {
  symbol: string;
  name: string;
  sector: string;
  at: string;
  kind: "call" | "presentation";
  headline: string[];
  raised: OutlookChange[];
  cut: OutlookChange[];
  dodged: { question: string; text: string }[];
};

export type StockFacts = {
  symbol: string;
  name: string;
  sector: string;
  industry: string | null;
  about: string | null;
  price: number | null;
  dayPct: number | null;
  r1y: number | null;
  mcap: number | null;
  pe: number | null;
  /** The middle P/E of the companies we cover in the same sector. */
  sectorPe: number | null;
  roe: number | null;
  debtToEquity: number | null;
  strength: number | null;
  scans: string[];
  cautions: string[];
  call: { at: string; kind: "call" | "presentation"; headline: string[] } | null;
};

export type WeekFacts = {
  asOf: string;
  nifty: number | null;
  rose: number;
  above200: { now: number; before: number };
  up: { symbol: string; name: string; r: number }[];
  down: { symbol: string; name: string; r: number }[];
  sectors: { name: string; r: number }[];
};

export type MarketingInputs = {
  builtAt: number;
  /** The latest trading session, YYYY-MM-DD in India. */
  session: string;
  previousSession: string | null;
  /** The session the scan figures were last worked out for. */
  dataAsOf: string | null;
  covered: number;
  /** The Nifty's own returns, for comparing a stock with the market. */
  nifty: { r1w: number | null; r1m: number | null; r1y: number | null };
  indices: IndexMove[];
  breadth: { up: number; down: number; flat: number; highs: number; lows: number } | null;
  /** Average move of each sector's stocks on the session, largest first. */
  sectors: { name: string; changePct: number; n: number }[];
  movers: { up: Mover[]; down: Mover[] };
  scans: ScanSummary[];
  anyRecord: RecordFacts | null;
  recordFrom: string | null;
  recordTo: string | null;
  /** Calls filed in the past fortnight, newest first. */
  calls: CallSummary[];
  /** Companies worth explaining today, most notable first. */
  stocks: StockFacts[];
  week: WeekFacts | null;
  /** Stocks most discussed on Indian investing forums and in headlines over the past day. */
  buzz: BuzzFacts[] | null;
};

export type BuzzFacts = { symbol: string; name: string; posts: number; headlines: number; dayPct: number | null };
