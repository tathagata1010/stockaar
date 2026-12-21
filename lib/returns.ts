export type PricePoint = { t: number; p: number };
export type Mode = "lumpsum" | "sip";
export type Outcome = {
  invested: number;
  value: number;
  /** Yearly rate: CAGR for a lumpsum, money-weighted for a SIP. Null under a year. */
  annualised: number | null;
  /** Largest fall in price from a peak, as a positive percentage. */
  worstFall: number;
  path: { t: number; v: number }[];
};

const YEAR = 365.25 * 24 * 3600 * 1000;

function yearlyRate(flows: { t: number; amount: number }[], value: number, end: number): number {
  const worth = (r: number) => flows.reduce((s, f) => s + f.amount * (1 + r) ** ((end - f.t) / YEAR), 0);
  let lo = -0.99;
  let hi = 10;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (worth(mid) > value) hi = mid;
    else lo = mid;
  }
  return ((lo + hi) / 2) * 100;
}

/** Replays an investment on past prices. Excludes dividends, charges and tax. */
export function simulate(points: PricePoint[], mode: Mode, amount: number, from: number): Outcome | null {
  const series = points.filter((p) => p.t >= from && p.p > 0);
  if (series.length < 2 || !(amount > 0)) return null;

  let units = 0;
  let invested = 0;
  let month = "";
  let peak = 0;
  let worstFall = 0;
  const flows: { t: number; amount: number }[] = [];
  const path = series.map(({ t, p }, i) => {
    const m = new Date(t).toISOString().slice(0, 7);
    if (mode === "lumpsum" ? i === 0 : m !== month) {
      units += amount / p;
      invested += amount;
      flows.push({ t, amount });
    }
    month = m;
    peak = Math.max(peak, p);
    worstFall = Math.max(worstFall, (1 - p / peak) * 100);
    return { t, v: units * p };
  });

  const value = path[path.length - 1].v;
  const end = series[series.length - 1].t;
  const annualised = end - series[0].t >= YEAR * 0.95 ? yearlyRate(flows, value, end) : null;
  return { invested, value, annualised, worstFall, path };
}
