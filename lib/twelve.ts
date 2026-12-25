// The twelve companies whose stories run today, each picked by a fixed rule and shown with the reason.
import type { ScanData } from "./scan-data";

export type Billing = { symbol: string; name: string; /** Why it is on today's list. */ why: string };
/** Lists that a company can be picked from, each with why in a few words. */
const FROM: { scan: string; why: string }[] = [
  { scan: "fresh-52-week-highs", why: "Set a one-year high" },
  { scan: "targets-raised", why: "Raised a target on its latest call" },
  { scan: "quality-on-a-dip", why: "Strong company, price down" },
  { scan: "volume-surge", why: "Traded far more than usual" },
  { scan: "best-quarter", why: "Best quarter of the year" },
  { scan: "promoters-buying", why: "Its promoters are buying" },
  { scan: "strength-leaders", why: "Among the strongest prices" },
  { scan: "back-to-profit", why: "Back to profit" },
  { scan: "profit-sliding", why: "Profit has been sliding" },
  { scan: "quality-low-debt", why: "Earns well, owes little" },
];
const LARGE = 1e11;

/** Today's twelve: the biggest rise and fall among larger companies, then one from each list, a different one each session. */
export function twelveOf(data: ScanData): Billing[] {
  const { rows, byScan } = data.results, all = Object.values(rows).filter((r) => (r.mc ?? 0) >= LARGE && r.d !== null), out: Billing[] = [];
  const add = (symbol: string | undefined, why: string) => { const r = symbol ? rows[symbol] : undefined; if (r && !out.some((o) => o.symbol === r.s)) { out.push({ symbol: r.s, name: r.n, why }); return true; } return false; };
  const byMove = [...all].sort((a, b) => b.d! - a.d!), turn = Math.floor(data.snap.asOf / 86_400_000);
  add(byMove[0]?.s, "The day's biggest rise"); add(byMove.at(-1)?.s, "The day's biggest fall");
  FROM.forEach(({ scan, why }, i) => {
    const list = (byScan[scan] ?? []).filter((s) => (rows[s]?.mc ?? 0) >= LARGE).sort((a, b) => rows[b].mc! - rows[a].mc!).slice(0, 12);
    for (let k = 0; k < list.length; k++) if (add(list[(turn + i + k) % list.length], why)) break;
  });
  return out;
}
