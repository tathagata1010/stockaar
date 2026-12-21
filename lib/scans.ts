import type { ReportedPeriod } from "./fundamentals";
import type { OutlookView } from "./outlook-view";
import { PRICE_RULES, inUptrend } from "./price-rules";
import type { Stage, StockTechnical, TechnicalSnapshot } from "./technical-universe";
import type { UniverseRow } from "./universe";

export type ScanGroup = "Price" | "Volume" | "Results" | "Business" | "Combined" | "Caution";

type Ctx = { row: UniverseRow; t: StockTechnical | null; nifty: TechnicalSnapshot["nifty"] | null };

export type Scan = {
  id: string;
  name: string;
  group: ScanGroup;
  /** What it finds, in one line. */
  finds: string;
  /** The exact rule, so nobody has to trust a black box. */
  rule: string;
  /** What to check next. Never an instruction to trade. */
  check: string;
  sort: ScanSort;
  test: (c: Ctx) => boolean;
};

export type ScanSort = "d" | "r1m" | "r3m" | "r6m" | "r1y" | "pe" | "mc" | "vol" | "rsi" | "roe" | "dy" | "st" | "ey" | "fs" | "rc" | "cf" | "fy" | "p3" | "mf" | "ig";

const FINANCIAL = new Set(["Banks", "NBFC", "Insurance"]);
/** Fundamentals arrive as fractions; a missing value never passes a test. */
const pct = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? v * 100 : NaN);
const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);

/** Price scans share their rule with the track record, so the two can never drift apart. */
const price = (id: string) => ({ t, nifty, row }: Ctx) => !!t && PRICE_RULES[id]({ t, nifty, day: row.quote?.changePct ?? null });

const MAX_RESULT_AGE = 150 * 86_400_000;
/** The last quarters, if the newest one is recent enough to call "latest". */
function recentQuarters(row: UniverseRow, need: number): ReportedPeriod[] | null {
  const q = row.fundamentals?.quarters;
  if (!q || q.length < need) return null;
  return Date.now() - Date.parse(q[q.length - 1].end) < MAX_RESULT_AGE ? q.slice(-need) : null;
}
const margin = (q: ReportedPeriod) => q.profit / q.sales;

export const SCANS: Scan[] = [
  // Price
  { id: "fresh-52-week-highs", name: "Fresh 52-week highs", group: "Price", sort: "r3m",
    finds: "Stocks that set a new one-year high in the last five sessions and are holding near it.",
    rule: "Highest close of the past year was within 5 sessions, and the price is within 3% of it.",
    check: "Whether profits grew too, or only the price.",
    test: price("fresh-52-week-highs") },
  { id: "six-month-breakouts", name: "Six-month breakouts", group: "Price", sort: "vol",
    finds: "Stocks that just moved above their highest price of the past six months.",
    rule: "Price is above the six-month high set before this week, and was below it five sessions ago.",
    check: "Whether volume rose with the move. Breakouts on thin volume often fade.",
    test: price("six-month-breakouts") },
  { id: "steady-uptrend", name: "Steady uptrend", group: "Price", sort: "r3m",
    finds: "Stocks trading in order: price above the 50-day average, which is above the 200-day.",
    rule: "Price > 50-day average > 200-day average, with a positive three-month return.",
    check: "How far the price has run above its average.",
    test: price("steady-uptrend") },
  { id: "pullback-in-uptrend", name: "Pullback in an uptrend", group: "Price", sort: "r1y",
    finds: "Rising stocks that have dipped from their high but kept their long-term trend.",
    rule: "50-day average above the 200-day, price above the 200-day, and 8% to 20% below the one-year high.",
    check: "The reason for the dip: market-wide or company news.",
    test: price("pullback-in-uptrend") },
  { id: "new-golden-cross", name: "New golden cross", group: "Price", sort: "r3m",
    finds: "Stocks whose medium-term trend has just turned up.",
    rule: "50-day average crossed above the 200-day within the last 15 sessions.",
    check: "It is a lagging signal, so see how much of the move has already happened.",
    test: price("new-golden-cross") },
  { id: "recovering", name: "Recovering from a fall", group: "Price", sort: "r1m",
    finds: "Stocks that fell over six months and have started to rise.",
    rule: "Six-month return below -15%, one-month return above 5%.",
    check: "Whether results improved or the price simply bounced.",
    test: price("recovering") },
  { id: "quiet-range", name: "Trading in a tight range", group: "Price", sort: "mc",
    finds: "Stocks that have barely moved for six weeks.",
    rule: "Highest and lowest close of the past 30 sessions are within 8% of each other.",
    check: "Upcoming results or news that could end the calm.",
    test: price("quiet-range") },
  { id: "beating-nifty", name: "Beating the Nifty", group: "Price", sort: "r3m",
    finds: "Stocks well ahead of the Nifty 50 over both three and six months.",
    rule: "Three-month return at least 15 points above the Nifty, and six-month return above it.",
    check: "Whether the whole sector is rising or just this company.",
    test: price("beating-nifty") },
  { id: "oversold", name: "Sold heavily (RSI below 30)", group: "Price", sort: "rsi",
    finds: "Stocks under unusually strong selling over the past few weeks.",
    rule: "14-day RSI below 30.",
    check: "A low RSI can stay low for months. Look for the cause first.",
    test: price("oversold") },

  { id: "overbought", name: "Bought heavily (RSI above 70)", group: "Price", sort: "rsi",
    finds: "Stocks under unusually strong buying over the past few weeks.",
    rule: "14-day RSI above 70.",
    check: "How far the price is above its averages, and what set off the buying.",
    test: price("overbought") },
  { id: "strength-leaders", name: "Strength leaders", group: "Price", sort: "st",
    finds: "The stocks that have outrun nine in ten others over the past year.",
    rule: "Strength rating of 90 or more.",
    check: "Whether profits rose with the price.",
    test: ({ t }) => num(t?.strength) >= 90 },
  { id: "gaining-strength", name: "Gaining strength", group: "Price", sort: "st",
    finds: "Stocks climbing the rankings quickly from the middle of the pack.",
    rule: "Strength rating of 60 or more, up at least 20 points in a month.",
    check: "What changed in the past month.",
    test: ({ t }) => num(t?.strength) >= 60 && num(t?.strength) - num(t?.strengthBefore) >= 20 },

  // Volume
  { id: "volume-surge", name: "Volume surge", group: "Volume", sort: "vol",
    finds: "Stocks trading at least three times their usual volume.",
    rule: "Latest session volume is 3x the previous 20-session average or more.",
    check: "Block deals, results or news behind the activity.",
    test: price("volume-surge") },
  { id: "rising-interest", name: "Rising interest", group: "Volume", sort: "r1m",
    finds: "Stocks where volume has been building for two weeks while the price rises.",
    rule: "10-session average volume is 1.5x the 50-session average, with a positive one-month return.",
    check: "Delivery volume on the exchange site, to tell investors from day traders.",
    test: price("rising-interest") },
  { id: "strong-day", name: "Strong day on high volume", group: "Volume", sort: "d",
    finds: "Stocks up 4% or more in the latest session with above-normal volume.",
    rule: "Day change between 4% and 25%, and volume at least 1.5x the 20-session average.",
    check: "What was announced. Moves without news often reverse.",
    test: price("strong-day") },

  // Results
  { id: "sales-and-profit-up", name: "Sales and profit both up", group: "Results", sort: "ey",
    finds: "Companies whose latest quarter beat the same quarter last year on both counts.",
    rule: "Latest quarter: sales up more than 10% and profit up more than 15% on a year ago.",
    check: "Other income and one-off gains in the profit figure.",
    test: ({ row }) => !!recentQuarters(row, 1) && pct(row.fundamentals?.revenueGrowth) > 10 && pct(row.fundamentals?.earningsGrowth) > 15 },
  { id: "best-quarter", name: "Best quarter of the year", group: "Results", sort: "ey",
    finds: "Companies whose latest sales and profit are the highest of their last four quarters.",
    rule: "Sales and net profit both higher than in each of the previous three quarters.",
    check: "Seasonal businesses, where one quarter is always the biggest.",
    test: ({ row }) => {
      const q = recentQuarters(row, 4);
      return !!q && q.slice(0, 3).every((p) => q[3].sales > p.sales && q[3].profit > p.profit);
    } },
  { id: "back-to-profit", name: "Back to profit", group: "Results", sort: "mc",
    finds: "Companies that made money last quarter after losing it the quarter before.",
    rule: "Net profit above zero in the latest quarter and below zero in the one before.",
    check: "Whether the main business turned, or an asset was sold.",
    test: ({ row }) => {
      const q = recentQuarters(row, 2);
      return !!q && q[1].profit > 0 && q[0].profit < 0;
    } },
  { id: "margins-improving", name: "Margins improving", group: "Results", sort: "ey",
    finds: "Companies keeping more of each rupee of sales, three quarters running.",
    rule: "Net profit margin higher in each of the last three quarters than in the one before it.",
    check: "Raw material prices, which can reverse.",
    test: ({ row }) => {
      const q = recentQuarters(row, 4);
      return !!q && q[0].profit > 0 && [1, 2, 3].every((i) => margin(q[i]) > margin(q[i - 1]));
    } },

  // Business
  { id: "fast-growers", name: "Fast growers", group: "Business", sort: "mc",
    finds: "Companies growing both sales and profit quickly.",
    rule: "Revenue growth above 20% and earnings growth above 25%, year on year.",
    check: "Whether growth came from the main business or a one-off gain.",
    test: ({ row: { fundamentals: f } }) => pct(f?.revenueGrowth) > 20 && pct(f?.earningsGrowth) > 25 },
  { id: "quality-low-debt", name: "High return, low debt", group: "Business", sort: "roe",
    finds: "Companies that earn well on shareholders' money without borrowing much.",
    rule: "Return on equity above 18%, debt below 50% of equity, profit margin above 10%. Financial companies excluded.",
    check: "Whether returns held up over five years, not just one.",
    test: ({ row: { fundamentals: f, entry } }) =>
      !FINANCIAL.has(entry.sector) && pct(f?.returnOnEquity) > 18 && num(f?.debtToEquity) < 50 && pct(f?.profitMargin) > 10 },
  { id: "low-price-to-earnings", name: "Low price for the profit", group: "Business", sort: "pe",
    finds: "Profitable companies priced at a low multiple of their earnings.",
    rule: "P/E between 0 and 15, return on equity above 12%, earnings not shrinking by more than 10%.",
    check: "Cyclical profits. A low P/E at the top of a cycle can mislead.",
    test: ({ row: { fundamentals: f } }) =>
      num(f?.trailingPE) > 0 && num(f?.trailingPE) < 15 && pct(f?.returnOnEquity) > 12 && !(pct(f?.earningsGrowth) < -10) },
  { id: "dividend-payers", name: "Dividend payers", group: "Business", sort: "dy",
    finds: "Profitable companies paying out 3% or more a year.",
    rule: "Dividend yield between 3% and 15%, with positive earnings per share.",
    check: "Whether the last dividend was special, and what share of profit it used.",
    test: ({ row: { fundamentals: f } }) => pct(f?.dividendYield) >= 3 && pct(f?.dividendYield) <= 15 && num(f?.trailingEps) > 0 },
  { id: "wide-margins", name: "Wide margins", group: "Business", sort: "mc",
    finds: "Companies that keep a large part of every rupee they sell.",
    rule: "Profit margin above 20% and operating margin above 25%. Financial companies excluded.",
    check: "Other income, which can inflate the profit margin.",
    test: ({ row: { fundamentals: f, entry } }) =>
      !FINANCIAL.has(entry.sector) && pct(f?.profitMargin) > 20 && pct(f?.operatingMargin) > 25 },

  { id: "getting-healthier", name: "Getting healthier (Piotroski)", group: "Business", sort: "fs",
    finds: "Companies that improved on eight or nine of nine basic health questions in a year.",
    rule: "Piotroski score of 8 or 9, from the last two annual reports. Financial companies excluded.",
    check: "What went right. Open the stock to see all nine answers.",
    test: ({ row }) => num(row.metrics?.fscore) >= 8 },
  { id: "magic-formula", name: "Magic Formula", group: "Business", sort: "mf",
    finds: "The 30 best companies by Joel Greenblatt's ranking: good businesses at a low price.",
    rule: "Ranked by operating profit against total value, and by return on capital; the two places are added and the best 30 kept. Over ₹1,000 Cr, financial companies excluded.",
    check: "Whether last year's profit was unusually high. The formula only looks back one year.",
    test: ({ row }) => num(row.metrics?.magic) <= 30 },
  { id: "profit-backed-by-cash", name: "Profit backed by cash", group: "Business", sort: "cf",
    finds: "Companies whose profit turned up as real money, not just on paper.",
    rule: "Cash from the business at least equal to profit over three years, return on capital above 15%. Financial companies excluded.",
    check: "Whether customers paid early once, which would not repeat.",
    test: ({ row }) => num(row.metrics?.cash) >= 100 && num(row.metrics?.roce) > 15 },
  { id: "cutting-debt", name: "Cutting debt", group: "Business", sort: "mc",
    finds: "Companies that have paid off a good part of what they owed.",
    rule: "Total debt down 30% or more in three years, and the company makes a profit. Financial companies excluded.",
    check: "Whether the money came from the business, or from selling assets or new shares.",
    test: ({ row }) => num(row.metrics?.debt3) <= -30 && pct(row.fundamentals?.profitMargin) > 0 },
  { id: "free-cash", name: "Plenty of free cash", group: "Business", sort: "fy",
    finds: "Companies left with a lot of cash for their size after paying for upkeep and expansion.",
    rule: "Free cash flow, averaged over three years, is 5% or more of market value. Financial companies excluded.",
    check: "What it does with the cash: dividends, debt, or piling it up.",
    test: ({ row }) => num(row.metrics?.fcfy) >= 5 },
  { id: "steady-growers", name: "Steady growers", group: "Business", sort: "p3",
    finds: "Companies whose sales and profit rose every single year we have on record.",
    rule: "Sales and profit higher in each of the last three financial years than the year before, and return on equity above 15%.",
    check: "The price. Steady companies are often expensive.",
    test: ({ row }) => !!row.metrics?.steady && pct(row.fundamentals?.returnOnEquity) > 15 },
  { id: "targets-raised", name: "Raised their targets", group: "Business", sort: "mc",
    finds: "Companies whose management expects more than it did one quarter ago.",
    rule: "On the latest call, at least one target is higher than on the call before, and none is lower.",
    check: "Whether the higher target came with a reason, or only hope.",
    test: ({ row }) => num(row.outlook?.raised) > 0 && !num(row.outlook?.cut) },
  { id: "management-upbeat", name: "Management expects growth", group: "Business", sort: "mc",
    finds: "Companies whose management gave several figures for growth ahead, and no warnings.",
    rule: "In the latest call or presentation we read: three or more expectations with a figure, and none pointing down.",
    check: "Whether the same management met its earlier targets. Everyone sounds confident on a call.",
    test: ({ row }) => row.outlook?.view === "upbeat" },

  // Combined
  { id: "growth-with-momentum", name: "Growth with momentum", group: "Combined", sort: "r3m",
    finds: "Growing companies whose share price is rising too.",
    rule: "Revenue growth above 15%, earnings growth above 20%, in an uptrend and within 15% of the one-year high.",
    check: "The P/E. Good news may already be in the price.",
    test: ({ row: { fundamentals: f }, t }) =>
      pct(f?.revenueGrowth) > 15 && pct(f?.earningsGrowth) > 20 && inUptrend(t) && t!.gapFromHigh <= 15 },
  { id: "cheap-and-rising", name: "Low P/E, price rising", group: "Combined", sort: "r3m",
    finds: "Low-multiple companies the market has started to notice.",
    rule: "P/E between 0 and 20, return on equity above 12%, above the 200-day average, three-month return above 5%.",
    check: "What changed in the last quarter.",
    test: ({ row: { fundamentals: f }, t }) =>
      num(f?.trailingPE) > 0 && num(f?.trailingPE) < 20 && pct(f?.returnOnEquity) > 12 && !!t && t.close > num(t.sma200) && num(t.r3m) > 5 },
  { id: "quality-on-a-dip", name: "Strong company, price down", group: "Combined", sort: "r6m",
    finds: "High-return companies trading well below their one-year high.",
    rule: "Return on equity above 18%, debt below 50% of equity, and price 25% or more below the one-year high. Financial companies excluded.",
    check: "Why it fell. Sometimes the market sees the problem before the numbers do.",
    test: ({ row: { fundamentals: f, entry }, t }) =>
      !FINANCIAL.has(entry.sector) && pct(f?.returnOnEquity) > 18 && num(f?.debtToEquity) < 50 && num(t?.gapFromHigh) >= 25 },

  // Caution
  { id: "profit-sliding", name: "Profit sliding", group: "Caution", sort: "mc",
    finds: "Companies whose profit has fallen quarter after quarter.",
    rule: "Net profit lower in each of the last three quarters than in the one before it.",
    check: "What management blamed, and whether it has ended.",
    test: ({ row }) => {
      const q = recentQuarters(row, 4);
      return !!q && [1, 2, 3].every((i) => q[i].profit < q[i - 1].profit);
    } },
  { id: "profit-without-cash", name: "Profit without cash", group: "Caution", sort: "cf",
    finds: "Companies that report a profit but collect little of it.",
    rule: "Cash from the business under half of profit over three years. Financial companies excluded.",
    check: "Unpaid bills from customers, and stock that is not selling.",
    test: ({ row }) => num(row.metrics?.cash) < 50 },
  { id: "more-shares", name: "Issuing many new shares", group: "Caution", sort: "mc",
    finds: "Companies where each share owns a smaller slice than it used to.",
    rule: "Number of shares up more than 15% in three years.",
    check: "What the money raised was used for. Mergers also add shares.",
    test: ({ row }) => num(row.metrics?.shares3) > 15 },
  { id: "thin-interest-cover", name: "Struggling with interest", group: "Caution", sort: "mc",
    finds: "Companies whose operating profit barely covers the interest they owe.",
    rule: "Operating profit under 1.5 times interest in the last financial year. Financial companies excluded.",
    check: "When the loans fall due, and whether profit is improving.",
    test: ({ row }) => num(row.metrics?.icov) < 1.5 },
  { id: "targets-cut", name: "Cut their targets", group: "Caution", sort: "mc",
    finds: "Companies whose management now expects less than it did one quarter ago.",
    rule: "On the latest call, at least one target is lower than on the call before.",
    check: "Whether the cause is the company or its industry. Open the stock for the exact words.",
    test: ({ row }) => num(row.outlook?.cut) > 0 },
  { id: "management-careful", name: "Management is cautious", group: "Caution", sort: "mc",
    finds: "Companies whose management warned at least as often as it promised.",
    rule: "In the latest call or presentation we read: as many expectations pointing down as up.",
    check: "Whether the problem is short or lasting. Open the stock to read the exact words.",
    test: ({ row }) => row.outlook?.view === "careful" },
  { id: "heavy-debt", name: "Heavy debt", group: "Caution", sort: "mc",
    finds: "Companies that owe much more than their shareholders have put in.",
    rule: "Debt above 150% of equity. Financial companies excluded, since borrowing is their business.",
    check: "Whether operating profit comfortably covers interest.",
    test: ({ row: { fundamentals: f, entry } }) => !FINANCIAL.has(entry.sector) && num(f?.debtToEquity) > 150 },
  { id: "shrinking-business", name: "Shrinking business", group: "Caution", sort: "mc",
    finds: "Companies where sales and profit are both falling.",
    rule: "Revenue down more than 5% and earnings down more than 10%, year on year.",
    check: "Whether the decline is seasonal, cyclical or lasting.",
    test: ({ row: { fundamentals: f } }) => pct(f?.revenueGrowth) < -5 && pct(f?.earningsGrowth) < -10 },
  { id: "loss-making", name: "Making a loss", group: "Caution", sort: "mc",
    finds: "Companies that lost money over the past twelve months.",
    rule: "Negative profit margin.",
    check: "Cash in hand, and how long it lasts at this rate.",
    test: ({ row: { fundamentals: f } }) => pct(f?.profitMargin) < 0 },
  { id: "very-high-pe", name: "Very high P/E", group: "Caution", sort: "pe",
    finds: "Stocks priced at more than 80 years of current profit.",
    rule: "Trailing P/E above 80.",
    check: "How fast profit must grow to justify the price.",
    test: ({ row: { fundamentals: f } }) => num(f?.trailingPE) > 80 },
  { id: "in-a-downtrend", name: "In a steep downtrend", group: "Caution", sort: "r3m",
    finds: "Stocks below their long-term average and still falling.",
    rule: "Price below the 200-day average and a three-month return below -20%.",
    check: "Company announcements during the fall.",
    test: price("in-a-downtrend") },
];

export const SCAN_GROUPS: { group: ScanGroup; intro: string }[] = [
  { group: "Price", intro: "What the share price is doing" },
  { group: "Volume", intro: "Where trading activity changed" },
  { group: "Results", intro: "What the latest quarter showed" },
  { group: "Business", intro: "How the company itself is doing" },
  { group: "Combined", intro: "Business and price together" },
  { group: "Caution", intro: "Things worth knowing before you go further" },
];

export const findScan = (id: string) => SCANS.find((s) => s.id === id) ?? null;

/** Compact row sent to the browser table. */
export type ScanRow = {
  s: string; n: string; sec: string;
  p: number | null; d: number | null;
  r1m: number | null; r3m: number | null; r6m: number | null; r1y: number | null;
  pe: number | null; mc: number | null; vol: number | null; rsi: number | null;
  roe: number | null; dy: number | null;
  /** Strength rating now, and its change over a month. */
  st: number | null; sd: number | null;
  stage: Stage | null;
  /** Small one-year price chart. */
  sp: number[];
  /** Latest quarter: closing date, sales and profit growth on a year ago, and profit for each quarter. */
  q: string | null; ry: number | null; ey: number | null; qp: number[];
  deb: number | null; hi: number | null; sc: number | null;
  /** From four years of statements: Piotroski, return on capital, cash against profit, cash yield, 3-year growth, Magic Formula place, growth priced in. */
  fs: number | null; rc: number | null; cf: number | null; fy: number | null; s3: number | null; p3: number | null; mf: number | null; ig: number | null;
  /** What management expects. */
  ol: OutlookView | null;
  /** Scans passed, and how many of those are cautions. */
  m: number; c: number;
};

export type ScanResults = {
  counts: Record<string, number>;
  byScan: Record<string, string[]>;
  bySymbol: Record<string, string[]>;
  rows: Record<string, ScanRow>;
};

const orNull = (n: number) => (Number.isFinite(n) ? n : null);

export function scansFor(row: UniverseRow, snap: TechnicalSnapshot | null): Scan[] {
  const ctx: Ctx = { row, t: snap?.rows[row.entry.symbol] ?? null, nifty: snap?.nifty ?? null };
  return SCANS.filter((s) => s.test(ctx));
}

export function toScanRow(row: UniverseRow, t: StockTechnical | null, hits: Scan[]): ScanRow {
  const f = row.fundamentals;
  const quarters = f?.quarters ?? [];
  return {
    s: row.entry.symbol, n: row.entry.name, sec: row.entry.sector,
    p: row.quote?.lastPrice ?? t?.close ?? null,
    d: row.quote?.changePct ?? null,
    r1m: t?.r1m ?? null, r3m: t?.r3m ?? null, r6m: t?.r6m ?? null, r1y: t?.r1y ?? null,
    pe: orNull(num(f?.trailingPE)), mc: orNull(num(f?.marketCap)),
    vol: t?.volRatio ?? null, rsi: t?.rsi ?? null,
    roe: orNull(pct(f?.returnOnEquity)), dy: orNull(pct(f?.dividendYield)),
    st: t?.strength ?? null,
    sd: t?.strength != null && t.strengthBefore != null ? t.strength - t.strengthBefore : null,
    stage: t?.stage ?? null,
    sp: t?.spark ?? [],
    q: quarters[quarters.length - 1]?.end ?? null,
    ry: orNull(pct(f?.revenueGrowth)), ey: orNull(pct(f?.earningsGrowth)),
    // Only their shape is drawn, so scale to the largest and keep the sign.
    qp: shape(quarters.map((q) => q.profit)),
    deb: orNull(num(f?.debtToEquity)), hi: t?.gapFromHigh ?? null, sc: row.scorecard?.composite ?? null,
    fs: row.metrics?.fscore ?? null, rc: row.metrics?.roce ?? null, cf: row.metrics?.cash ?? null, fy: row.metrics?.fcfy ?? null,
    s3: row.metrics?.sales3 ?? null, p3: row.metrics?.profit3 ?? null, mf: row.metrics?.magic ?? null, ig: row.metrics?.implied ?? null,
    ol: row.outlook?.view ?? null,
    m: hits.filter((h) => h.group !== "Caution").length,
    c: hits.filter((h) => h.group === "Caution").length,
  };
}

function shape(values: number[]): number[] {
  const top = Math.max(...values.map(Math.abs), 0);
  return top ? values.map((v) => Math.round((v / top) * 100)) : [];
}

function compute(universe: UniverseRow[], snap: TechnicalSnapshot): ScanResults {
  const out: ScanResults = { counts: {}, byScan: {}, bySymbol: {}, rows: {} };
  for (const s of SCANS) out.byScan[s.id] = [];
  for (const row of universe) {
    const sym = row.entry.symbol;
    const hits = scansFor(row, snap);
    const t = snap.rows[sym];
    for (const h of hits) out.byScan[h.id].push(sym);
    out.bySymbol[sym] = hits.map((h) => h.id);
    out.rows[sym] = toScanRow(row, t ?? null, hits);
  }
  for (const s of SCANS) out.counts[s.id] = out.byScan[s.id].length;
  return out;
}

let memo: { universe: UniverseRow[]; builtAt: number; results: ScanResults } | null = null;

export function runScans(universe: UniverseRow[], snap: TechnicalSnapshot): ScanResults {
  if (memo?.universe !== universe || memo.builtAt !== snap.builtAt) {
    memo = { universe, builtAt: snap.builtAt, results: compute(universe, snap) };
  }
  return memo.results;
}
