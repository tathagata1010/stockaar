import type { Saved, Trade } from "./types";

const t = (s: string, day: string, q: number, p: number, buy = true): Trade => ({ s, day, buy, q, p });
/** Made up, at prices near those of the day, so the page can be looked at before adding a file. Prices are as they were then: Reliance, HDFC Bank and BEL have since given bonus shares or split. */
export const SAMPLE: Saved = {
  v: 1, held: [], left: [], sample: true, files: [{ name: "A made-up example", kind: "trades", rows: 15, day: "2026-12-01" }],
  trades: [
    t("BEL", "2022-08-22", 60, 295), t("HDFCBANK", "2022-12-05", 15, 1610), t("INFY", "2023-01-16", 20, 1505), t("TMPV", "2023-03-20", 50, 412), t("RELIANCE", "2023-04-10", 12, 2335),
    t("ITC", "2023-05-15", 80, 425), t("TITAN", "2023-06-12", 8, 2900), t("SBIN", "2023-08-21", 40, 565), t("HDFCBANK", "2023-10-30", 10, 1480), t("SUNPHARMA", "2024-01-15", 15, 1300),
    t("INFY", "2024-09-16", 8, 1945, false), t("NIFTYBEES", "2024-11-18", 100, 262), t("BHARTIARTL", "2025-02-17", 12, 1720), t("ETERNAL", "2025-04-07", 120, 210), t("TITAN", "2026-02-09", 4, 3500),
  ],
};
