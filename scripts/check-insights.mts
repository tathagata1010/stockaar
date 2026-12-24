// Run: npx tsx scripts/check-insights.mts
import assert from "node:assert/strict";
import { companyChecks } from "../lib/checks";
import { extractSymbols } from "../lib/mentions";
import { simulate } from "../lib/returns";
import { SCANS, SCAN_GROUPS, runScans, scansFor } from "../lib/scans";
import { summarise, type TechnicalSnapshot } from "../lib/technical-universe";
import type { UniverseRow } from "../lib/universe";

const near = (a: number | null, b: number, tol = 0.01) => assert(a !== null && Math.abs(a - b) < tol, `${a} is not ${b}`);
const DAY = 86_400_000;

// --- returns
const start = Date.UTC(2024, 0, 1);
const flat = Array.from({ length: 731 }, (_, i) => ({ t: start + i * DAY, p: 100 }));
const doubled = flat.map((x, i) => ({ ...x, p: 100 * 2 ** (i / 365.25) }));
const lump = simulate(doubled, "lumpsum", 1000, start)!;
assert.equal(lump.invested, 1000);
near(lump.annualised, 100, 0.2);
assert.equal(lump.worstFall, 0);
const sip = simulate(flat, "sip", 500, start)!;
assert.equal(sip.invested, 24 * 500); // January 2024 to December 2025
near(sip.value, sip.invested);
near(sip.annualised, 0, 0.05);
near(simulate(doubled, "sip", 500, start)!.annualised, 100, 0.5);
near(simulate([100, 150, 75, 120].map((p, i) => ({ t: start + i * DAY, p })), "lumpsum", 1, start)!.worstFall, 50);
assert.equal(simulate(flat, "lumpsum", 0, start), null);
assert.equal(simulate(flat.slice(0, 60), "lumpsum", 10, start)!.annualised, null);

// --- technicals
const vol = (n: number) => Array(n).fill(1000);
const rising = Array.from({ length: 248 }, (_, i) => 100 + i);
const up = summarise(rising, [...vol(247), 4000])!;
assert.equal(up.sessionsSinceHigh, 0);
assert.equal(up.gapFromHigh, 0);
near(up.volRatio, 4);
near(up.r1y, 247);
assert.equal(up.rsi, 100);
assert.equal(summarise(rising.slice(0, 20), vol(20)), null);
const base = Array.from({ length: 245 }, (_, i) => 100 + (i % 2));
assert.equal(summarise([...base, 102, 104, 106], vol(248))!.breakout, true);
assert.equal(summarise([...base, 100, 100, 100], vol(248))!.breakout, false);
const turn = [...Array.from({ length: 235 }, (_, i) => 200 - i * 0.2), ...Array.from({ length: 13 }, (_, i) => 170 + i * 12)];
const t = summarise(turn, vol(248))!;
assert(t.crossAge !== null && t.crossAge > 0 && t.crossAge <= 15, `cross age ${t.crossAge}`);

// --- scans
const row = (f: object, sector = "IT", symbol = "X"): UniverseRow => ({
  entry: { symbol, name: symbol, exchange: "NSE", sector: sector as never },
  quote: null, fundamentals: f as never, scorecard: null, signal: null, rangePosition: null,
});
const snap: TechnicalSnapshot = { builtAt: 1, asOf: 1, nifty: { r1w: 0, r1m: 0, r3m: 0, r6m: 0, r1y: 0 }, rows: { X: { ...up, strength: null, strengthBefore: null, spark: [] } } };
const ids = (f: object, sector?: string, s: TechnicalSnapshot | null = null) => scansFor(row(f, sector), s).map((x) => x.id);
assert.deepEqual(ids({}), [], "missing data never passes a scan");
assert.deepEqual(ids({ debtToEquity: 200 }), ["heavy-debt"]);
assert.deepEqual(ids({ debtToEquity: 900 }, "Banks"), [], "lenders are not flagged for debt");
assert(ids({ returnOnEquity: 0.25, debtToEquity: 10, profitMargin: 0.2 }).includes("quality-low-debt"));
assert(ids({ trailingPE: 10, returnOnEquity: 0.2 }).includes("low-price-to-earnings"));
assert(!ids({ trailingPE: -5, returnOnEquity: 0.2 }).includes("low-price-to-earnings"));
assert(ids({}, "IT", snap).includes("fresh-52-week-highs"));
assert(ids({}, "IT", snap).includes("volume-surge"));
assert.equal(new Set(SCANS.map((s) => s.id)).size, SCANS.length);
assert(SCANS.every((s) => SCAN_GROUPS.some((g) => g.group === s.group)));
const res = runScans([row({ debtToEquity: 200 })], snap);
assert.equal(res.rows.X.c, 1);
assert.equal(res.rows.X.m + res.rows.X.c, res.bySymbol.X.length);

// --- checks
const checks = companyChecks({ profitMargin: -0.05, trailingEps: -2, debtToEquity: 300 } as never, "NBFC", null);
const find = (s: string) => checks.find((c) => c.label.includes(s))!;
assert.equal(find("profit?").status, "watch");
assert.equal(find("debt").status, "none");
assert.equal(find("P/E").detail, "No P/E, because it has no profit");
assert(companyChecks(null, "IT", null).every((c) => c.status === "none"));
// --- headline matching
const hits = (h: string) => [...extractSymbols(h)].sort();
for (const h of ["India's FTAs could add $162 billion to exports", "Indian children dream of becoming entrepreneurs", "FPIs pull money from power stocks", "Global cues to watch", "I have no idea what to do"])
  assert.deepEqual(hits(h), [], h);
assert(hits("India Cements board to meet on Friday").includes("INDIACEM"));
assert(hits("TCS wins a multi-year deal").includes("TCS"));
assert(hits("SBI raises deposit rates").includes("SBIN"));
assert(hits("L&T bags a large order").includes("LT"));
assert(hits("Infosys and Wipro slide").includes("INFY") && hits("Infosys and Wipro slide").includes("WIPRO"));
assert(hits("M&M launches a new SUV").includes("M&M"));
console.log(`insight checks passed (${SCANS.length} scans)`);
