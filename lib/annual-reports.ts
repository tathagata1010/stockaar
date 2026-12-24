import seed from "./annual-reports-seed.json";

/** For each company, its annual reports as [year it closed, link to NSE's copy], newest first. */
export type ReportFile = Record<string, [number, string][]>;
const FILE = seed as unknown as ReportFile;
export const annualReports = (symbol: string): { year: number; url: string }[] => (FILE[symbol] ?? []).map(([year, url]) => ({ year, url }));
