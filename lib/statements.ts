// Four years of profit, balance sheet and cash flow for every company, kept as one
// snapshot. Reports change four times a year, so this is rebuilt weekly.
import { getFiled, type Filed } from "./filed-results";
import { cache } from "react";
import { NSE_SYMBOLS } from "./nse-symbols";
import { loadSnapshot, saveSnapshot } from "./snapshot-store";

/** One financial year, in ₹ crore. Companies that report in dollars are converted at the current rate. */
export type YearFigures = {
  /** Closing month, such as "2026-03". */
  y: string;
  sales?: number; gross?: number; ebit?: number; op?: number; interest?: number; pbt?: number; tax?: number; profit?: number; dep?: number;
  assets?: number; ca?: number; cl?: number; cash?: number; stock?: number; dues?: number; ppe?: number; debt?: number; ltd?: number; equity?: number; shares?: number;
  ocf?: number; capex?: number; fcf?: number; icf?: number; fincf?: number;
};
export type Statements = Record<string, YearFigures[]>;

const TYPES: Record<string, keyof Omit<YearFigures, "y">> = {
  OperatingRevenue: "sales", TotalRevenue: "sales", GrossProfit: "gross", EBIT: "ebit", OperatingIncome: "op", InterestExpense: "interest", PretaxIncome: "pbt",
  TaxProvision: "tax", NetIncome: "profit", DepreciationAndAmortization: "dep", TotalAssets: "assets", CurrentAssets: "ca", CurrentLiabilities: "cl",
  CashAndCashEquivalents: "cash", Inventory: "stock", AccountsReceivable: "dues", NetPPE: "ppe", TotalDebt: "debt", LongTermDebt: "ltd", StockholdersEquity: "equity",
  OrdinarySharesNumber: "shares", OperatingCashFlow: "ocf", CapitalExpenditure: "capex", FreeCashFlow: "fcf", InvestingCashFlow: "icf", FinancingCashFlow: "fincf",
};

const KEY = "statements:v1";
const KEEP_SEC = 30 * 86_400;
const REFRESH_MS = 7 * 86_400_000;
const CONCURRENCY = 10;
const BUDGET_MS = 240_000;
const CR = 1e7;
const UA = { "User-Agent": "Mozilla/5.0" };

type Envelope = { builtAt: number; rows: Statements };
type Series = { meta?: { type?: string[] } } & Record<string, unknown>;
type Cell = { asOfDate?: string; currencyCode?: string; reportedValue?: { raw?: number } } | null;

export function parseStatements(result: Series[], rupeesPerDollar: number): YearFigures[] {
  const years = new Map<string, YearFigures>();
  for (const series of result) {
    const type = series.meta?.type?.[0] ?? "";
    const field = TYPES[type.replace(/^annual/, "")];
    if (!field) continue;
    for (const cell of (series[type] as Cell[] | undefined) ?? []) {
      const raw = cell?.reportedValue?.raw;
      const y = cell?.asOfDate?.slice(0, 7);
      if (!y || typeof raw !== "number" || !Number.isFinite(raw)) continue;
      const rate = cell!.currencyCode === "USD" && field !== "shares" ? rupeesPerDollar : 1;
      const row = years.get(y) ?? { y };
      row[field] = Number(((raw * rate) / CR).toPrecision(6));
      years.set(y, row);
    }
  }
  return [...years.values()].sort((a, b) => a.y.localeCompare(b.y)).slice(-5);
}

async function fetchOne(symbol: string, suffix: string, rate: number): Promise<YearFigures[]> {
  const types = Object.keys(TYPES).map((t) => `annual${t}`).join(",");
  const url = `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(symbol)}${suffix}?type=${types}&period1=1420070400&period2=${Math.floor(Date.now() / 1000)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (res?.ok) return parseStatements(((await res.json()) as { timeseries?: { result?: Series[] } }).timeseries?.result ?? [], rate);
    if (res && res.status !== 429 && res.status < 500) return [];
    await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
  }
  return [];
}

async function dollarRate(): Promise<number> {
  const res = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/INR=X?range=5d&interval=1d", { headers: UA, cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  const price = res?.ok ? ((await res.json()) as { chart?: { result?: { meta?: { regularMarketPrice?: number } }[] } }).chart?.result?.[0]?.meta?.regularMarketPrice : undefined;
  if (!price) throw new Error("no rupee rate");
  return price;
}

async function build(previous: Statements): Promise<Statements | null> {
  const deadline = Date.now() + BUDGET_MS;
  const rate = await dollarRate().catch(() => null);
  if (!rate) return null;
  // Companies the feed misses this time keep last week's figures.
  const rows: Statements = { ...previous };
  const queue = [...NSE_SYMBOLS];
  let found = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let e = queue.shift(); e && Date.now() < deadline; e = queue.shift()) {
      const years = await fetchOne(e.symbol, e.exchange === "BSE" ? ".BO" : ".NS", rate);
      if (years.length) { rows[e.symbol] = years; found++; }
    }
  }));
  if (found < NSE_SYMBOLS.length / 3) return null;
  await saveSnapshot<Envelope>(KEY, { builtAt: Date.now(), rows }, KEEP_SEC);
  return rows;
}

const shared = globalThis as typeof globalThis & { __stockaarStatements?: Promise<Statements | null> | null };
export async function warmStatements(): Promise<number> {
  const held = await loadSnapshot<Envelope>(KEY);
  const rows = await (shared.__stockaarStatements ??= build(held?.rows ?? {}).finally(() => { shared.__stockaarStatements = null; }));
  return rows ? Object.keys(rows).length : 0;
}

/** Null until the first build finishes. Never waits for it: pages work without these figures. */
export const getStatements = cache(async (): Promise<Statements | null> => {
  const held = await loadSnapshot<Envelope>(KEY);
  if (!held || Date.now() - held.builtAt > REFRESH_MS) warmStatements().catch(() => {});
  if (!held) return null;
  const filed = await getFiled();
  if (joined?.rows !== held.rows || joined.filed !== filed) joined = { rows: held.rows, filed, out: withFiledYears(held.rows, filed) };
  return joined.out;
});

let joined: { rows: Statements; filed: Record<string, Filed>; out: Statements } | null = null;

/** Yearly sales and profit as filed with NSE, over Yahoo's. The other lines stay Yahoo's. */
export function withFiledYears(rows: Statements, filed: Record<string, Filed>): Statements {
  return Object.fromEntries(Object.entries(rows).map(([symbol, years]) => {
    const official = new Map((filed[symbol]?.years ?? []).map((y) => [y.end.slice(0, 7), y]));
    return [symbol, official.size ? years.map((y) => { const o = official.get(y.y); return o ? { ...y, sales: o.s ?? y.sales, profit: o.p ?? y.profit } : y; }) : years];
  }));
}
