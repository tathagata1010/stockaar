// The one file "Made for you" needs about every company: a few figures, and which traits it
// has (lib/taste.ts). A visitor's own history is matched against it in their browser, so what
// somebody opens never reaches us, and the CDN answers nearly every request.
import { getConcalls } from "./concalls";
import { getIndexFile, getPayouts } from "./market-days";
import { getScanData, type ScanData } from "./scan-data";
import { screen } from "./screen";
import { TRAITS, type Facts } from "./taste";

const one = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? +v.toFixed(1) : null);
const YEAR = 366 * 86_400_000;

/** Traits are read off with the screener's own filters, so a link into the screener finds the same companies. */
export function factsOf(data: ScanData, calls: Record<string, { at: string }>, nifty: Facts["nifty"], splits: Facts["splits"]): Facts {
  const { rows } = data.results, list = data.universe.map((u) => rows[u.entry.symbol]).filter(Boolean), secs = [...new Set(list.map((r) => r.sec))].sort();
  const passing = TRAITS.map((t) => new Set(screen(data.universe, data.snap.rows, null, { [t.k]: t.v }).map((r) => r.entry.symbol)));
  return {
    at: new Date(data.snap.asOf + 19_800_000).toISOString().slice(0, 10), traits: TRAITS.map((t) => t.id), secs,
    s: list.map((r) => r.s), n: list.map((r) => r.n), c: list.map((r) => secs.indexOf(r.sec)),
    has: list.map((r) => passing.reduce((bits, p, i) => bits | (p.has(r.s) ? 1 << i : 0), 0)),
    p: list.map((r) => (r.p === null ? null : +r.p.toFixed(2))), d: list.map((r) => one(r.d)), y: list.map((r) => one(r.r1y)),
    pe: list.map((r) => one(r.pe)), ey: list.map((r) => one(r.ey)), rc: list.map((r) => one(r.rc)), de: list.map((r) => one(r.deb)), dy: list.map((r) => one(r.dy)),
    // In crores, which is all a size needs.
    mc: list.map((r) => (r.mc === null ? null : Math.round(r.mc / 1e7))),
    q: list.map((r) => r.q?.slice(0, 10) ?? null), k: list.map((r) => calls[r.s]?.at.slice(0, 10) ?? null),
    nifty, splits,
  };
}

export async function getFacts(): Promise<Facts | null> {
  const [data, calls, index, payouts] = await Promise.all([getScanData(), getConcalls().catch(() => ({})), getIndexFile(), getPayouts()]);
  if (!data) return null;
  const since = new Date(Date.now() - YEAR).toISOString().slice(0, 10), splits: Facts["splits"] = {};
  for (const [s, p] of Object.entries(payouts.rows)) { const late = p.s?.filter(([day]) => day > since); if (late?.length) splits[s] = late; }
  const days: string[] = [], closes: number[] = [];
  index.days.forEach((d, i) => { const c = index.rows["nifty-50"]?.d[i]; if (c && d > since) { days.push(d); closes.push(Math.round(c)); } });
  return factsOf(data, calls, { days, closes }, splits);
}
