/** Investing at the start of each month, with an optional yearly step-up and starting lumpsum. */
export function sipFutureValue(opts: {
  monthly: number;
  annualRatePct: number;
  years: number;
  stepUpPct?: number;
  lumpsum?: number;
}) {
  const { monthly, annualRatePct, years, stepUpPct = 0, lumpsum = 0 } = opts;
  const i = annualRatePct / 12 / 100;
  let value = lumpsum;
  let invested = lumpsum;
  let instalment = monthly;
  for (let m = 0; m < Math.round(years * 12); m++) {
    if (m > 0 && m % 12 === 0) instalment *= 1 + stepUpPct / 100;
    value = (value + instalment) * (1 + i);
    invested += instalment;
  }
  return { value, invested, gain: value - invested };
}

const STCG_RATE = 0.2;
const LTCG_RATE = 0.125;
const LTCG_EXEMPTION = 125_000;
const CESS = 0.04;
/** These rates apply to transfers on or after this date. */
const RATES_FROM = "2024-07-23";

/** Same calendar day twelve months later, clamped (29 Feb becomes 28 Feb). */
function addYear(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y + 1, m, 0)).getUTCDate();
  return `${y + 1}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export type GainsResult =
  | { ok: false; error: string }
  | {
      ok: true;
      term: "short" | "long";
      gain: number;
      exempt: number;
      taxable: number;
      tax: number;
      cess: number;
      total: number;
    };

/** Listed equity with STT paid. Excludes surcharge, set-off and the basic-exemption adjustment. */
export function equityGainsTax(o: {
  buyPrice: number;
  sellPrice: number;
  quantity: number;
  buyDate: string;
  sellDate: string;
  charges?: number;
  exemptionUsed?: number;
}): GainsResult {
  const { buyPrice, sellPrice, quantity, buyDate, sellDate, charges = 0, exemptionUsed = 0 } = o;
  const numbers = [buyPrice, sellPrice, quantity, charges, exemptionUsed];
  if (numbers.some((n) => !Number.isFinite(n) || n < 0) || quantity <= 0) {
    return { ok: false, error: "Enter positive numbers for price and quantity." };
  }
  if (!buyDate || !sellDate) return { ok: false, error: "Enter both dates." };
  if (sellDate < buyDate) return { ok: false, error: "The sell date is before the buy date." };
  if (sellDate < RATES_FROM) {
    return { ok: false, error: "This calculator covers sales on or after 23 July 2024. Earlier sales used different rates." };
  }
  const term = sellDate > addYear(buyDate) ? "long" : "short";
  if (term === "long" && buyDate < "2018-02-01") {
    return {
      ok: false,
      error:
        "Shares bought before 1 February 2018 use a grandfathering rule based on the 31 January 2018 price, which this calculator does not cover.",
    };
  }
  const gain = (sellPrice - buyPrice) * quantity - charges;
  const positive = Math.max(0, gain);
  const exempt = term === "long" ? Math.min(positive, Math.max(0, LTCG_EXEMPTION - exemptionUsed)) : 0;
  const taxable = positive - exempt;
  const tax = taxable * (term === "long" ? LTCG_RATE : STCG_RATE);
  const cess = tax * CESS;
  return { ok: true, term, gain, exempt, taxable, tax, cess, total: tax + cess };
}
