// Run: npm run check:data [-- SYMBOL ...]
// Compares our headline figures with screener.in's for a sample of companies and lists
// the ones that differ by more than the tolerance. Definitions differ a little (trailing
// twelve months against the last full year, consolidated against standalone), so small
// gaps are expected; large ones point to a data problem worth fixing.
// One request to screener.in every 1.2 seconds.
import fs from "node:fs";

for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { getFundamentals } = await import("../lib/fundamentals");

const SAMPLE = ["RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY", "ITC", "LT", "SBIN", "BHARTIARTL", "HINDUNILVR", "TITAN", "ASIANPAINT", "MARUTI", "SUNPHARMA", "BEL", "HAL", "TRENT", "DMART", "INDIGO", "ETERNAL", "NESTLEIND", "COALINDIA", "ONGC", "TATASTEEL", "WIPRO", "BAJFINANCE", "PIDILITIND", "WABAG", "KALYANKJIL", "PWL"];
const symbols = process.argv.slice(2).length ? process.argv.slice(2).map((s) => s.toUpperCase()) : SAMPLE;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36";
const TOLERANCE = 0.15;

type Theirs = { marketCap?: number; pe?: number; roe?: number; dividendYield?: number };
async function screener(symbol: string): Promise<Theirs | null> {
  for (const path of ["consolidated/", ""]) {
    const res = await fetch(`https://www.screener.in/company/${encodeURIComponent(symbol)}/${path}`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (!res?.ok) continue;
    const html = await res.text();
    const ratio = (name: string) => {
      const m = html.match(new RegExp(`<span class="name">\\s*${name}\\s*</span>[\\s\\S]*?<span class="number">([\\d,.-]+)</span>`));
      return m ? Number(m[1].replace(/,/g, "")) : undefined;
    };
    const out: Theirs = { marketCap: ratio("Market Cap"), pe: ratio("Stock P/E"), roe: ratio("ROE"), dividendYield: ratio("Dividend Yield") };
    if (out.marketCap) return out;
  }
  return null;
}

const gap = (ours: number | undefined, theirs: number | undefined) =>
  ours === undefined || theirs === undefined || !Number.isFinite(ours) || !Number.isFinite(theirs) || theirs === 0 ? null : ours / theirs - 1;

let flagged = 0;
console.log("symbol      field            ours        screener.in   gap");
for (const symbol of symbols) {
  const [f, t] = await Promise.all([getFundamentals(symbol, "NSE"), screener(symbol)]);
  if (!f || !t) { console.log(`${symbol.padEnd(11)} could not compare (${!f ? "no data here" : "screener.in did not answer"})`); continue; }
  const rows: [string, number | undefined, number | undefined, (v: number) => string][] = [
    ["market cap (Cr)", f.marketCap !== undefined ? f.marketCap / 1e7 : undefined, t.marketCap, (v) => Math.round(v).toLocaleString("en-IN")],
    ["P/E", f.trailingPE, t.pe, (v) => v.toFixed(1)],
    ["ROE %", f.returnOnEquity !== undefined ? f.returnOnEquity * 100 : undefined, t.roe, (v) => v.toFixed(1)],
    ["dividend yield %", f.dividendYield !== undefined ? f.dividendYield * 100 : undefined, t.dividendYield, (v) => v.toFixed(2)],
  ];
  for (const [field, ours, theirs, show] of rows) {
    const g = gap(ours, theirs);
    // Small figures (a 0.1% yield) can be far apart in ratio but close in fact.
    const close = ours !== undefined && theirs !== undefined && Math.abs(ours - theirs) < (field.startsWith("dividend") ? 0.15 : field === "ROE %" ? 2 : 0);
    if (g !== null && Math.abs(g) > TOLERANCE && !close) {
      flagged++;
      console.log(`${symbol.padEnd(11)} ${field.padEnd(16)} ${show(ours!).padStart(10)}  ${show(theirs!).padStart(12)}   ${g > 0 ? "+" : ""}${Math.round(g * 100)}%`);
    }
  }
  await new Promise((r) => setTimeout(r, 1200));
}
console.log(`\n${flagged} figures differ by more than ${TOLERANCE * 100}% across ${symbols.length} companies`);
process.exit(0);
