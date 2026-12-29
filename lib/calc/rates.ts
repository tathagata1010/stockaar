// Rates and limits that the government sets. They live here and nowhere else, each with the
// period it is for, so a change is one line. Every one can be typed over on the page.
// Check: small savings on the last day of each quarter, EPF and income tax once a year.

/** October to December 2026, Finance Ministry order of 30 September 2026. */
export const SAVINGS = { period: "October to December 2026", ppf: 7.1, sukanya: 8.2, senior: 8.2, nsc: 7.7, kvp: 7.5, kvpMonths: 115, mis: 7.4 };
/** 2025-26, as ratified in June 2026. */
export const EPF = { period: "2025-26", rate: 8.25, share: 12, pension: 8.33, /** From 17 September 2026. */ ceiling: 25_000 };
/** Income-tax Act, 2025, tax year 2026-27. The same rates as the year before. */
export const TAX_YEAR = "2026-27";
export const NEW_SLABS: [upTo: number, rate: number][] = [[400_000, 0], [800_000, 5], [1_200_000, 10], [1_600_000, 15], [2_000_000, 20], [2_400_000, 25], [Infinity, 30]];
export const OLD_SLABS: Record<"under60" | "60to79" | "80plus", [upTo: number, rate: number][]> = {
  under60: [[250_000, 0], [500_000, 5], [1_000_000, 20], [Infinity, 30]],
  "60to79": [[300_000, 0], [500_000, 5], [1_000_000, 20], [Infinity, 30]],
  "80plus": [[500_000, 0], [1_000_000, 20], [Infinity, 30]],
};
export const STANDARD = { new: 75_000, old: 50_000 };
export const REBATE = { new: { upTo: 1_200_000, most: 60_000 }, old: { upTo: 500_000, most: 12_500 } };
export const SURCHARGE: Record<"new" | "old", [over: number, rate: number][]> = { new: [[5_000_000, 10], [10_000_000, 15], [20_000_000, 25]], old: [[5_000_000, 10], [10_000_000, 15], [20_000_000, 25], [50_000_000, 37]] };
export const CESS = 4;
/** Rule 279, from 1 April 2026: half of salary in these, 40% everywhere else. */
export const HRA_HALF = "Mumbai, Delhi, Kolkata, Chennai, Bengaluru, Hyderabad, Pune or Ahmedabad";
export const GRATUITY_MOST = 2_000_000;
/** What the exchange and the government take from a trade, from 1 April 2026. Percent of the amount, or of the premium for options. */
export const TRADE = {
  delivery: { stt: [0.1, 0.1], fee: 0.00307, stamp: 0.015 }, intraday: { stt: [0, 0.025], fee: 0.00307, stamp: 0.003 },
  futures: { stt: [0, 0.05], fee: 0.00183, stamp: 0.002 }, options: { stt: [0, 0.15], fee: 0.03553, stamp: 0.003 },
} as const;
export const SEBI_FEE = 0.0001, GST_ON_FEES = 18;
