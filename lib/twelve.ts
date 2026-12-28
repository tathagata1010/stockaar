// The twelve companies whose stories run today, each picked by a fixed rule and shown with the reason.
import type { ScanData } from "./scan-data";
import type { Topic } from "./story-pick";
import { workOf } from "./work-names";

export type Billing = { symbol: string; name: string; /** Its line of work. */ work: string; /** Why it is on today's list. */ why: string; /** The picture its story should open with. */ lead: Topic };
/** Lists that a company can be picked from, each with why in a few words. */
const FROM: { scan: string; why: string; lead: Topic }[] = [
  { scan: "fresh-52-week-highs", why: "Set a one-year high", lead: "price" },
  { scan: "targets-raised", why: "Raised a target on its latest call", lead: "ahead" },
  { scan: "quality-on-a-dip", why: "Strong company, price down", lead: "price" },
  { scan: "volume-surge", why: "Traded far more than usual", lead: "today" },
  { scan: "best-quarter", why: "Best quarter of the year", lead: "results" },
  { scan: "promoters-buying", why: "Its promoters are buying", lead: "owners" },
  { scan: "strength-leaders", why: "Among the strongest prices", lead: "price" },
  { scan: "back-to-profit", why: "Back to profit", lead: "results" },
  { scan: "profit-sliding", why: "Profit has been sliding", lead: "results" },
  { scan: "quality-low-debt", why: "Earns well, owes little", lead: "money" },
];
const LARGE = 1e11;

/** Today's twelve: the biggest rise and fall among larger companies, then one from each list, a different one each session. */
export function twelveOf(data: ScanData): Billing[] {
  const { rows, byScan } = data.results, all = Object.values(rows).filter((r) => (r.mc ?? 0) >= LARGE && r.d !== null), out: Billing[] = [];
  const add = (symbol: string | undefined, why: string, lead: Topic) => { const r = symbol ? rows[symbol] : undefined; if (r && !out.some((o) => o.symbol === r.s)) { out.push({ symbol: r.s, name: r.n, work: workOf(r.s), why, lead }); return true; } return false; };
  const byMove = [...all].sort((a, b) => b.d! - a.d!), turn = Math.floor(data.snap.asOf / 86_400_000);
  add(byMove[0]?.s, "The day's biggest rise", "today"); add(byMove.at(-1)?.s, "The day's biggest fall", "today");
  FROM.forEach(({ scan, why, lead }, i) => {
    const list = (byScan[scan] ?? []).filter((s) => (rows[s]?.mc ?? 0) >= LARGE).sort((a, b) => rows[b].mc! - rows[a].mc!).slice(0, 12);
    for (let k = 0; k < list.length; k++) if (add(list[(turn + i + k) % list.length], why, lead)) break;
  });
  return out;
}
