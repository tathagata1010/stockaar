// One file with everything the portfolio page needs about every company: price, line of work,
// warnings, splits, dividends and the Nifty. A visitor's own holdings are matched against it in
// their browser, so no list of what somebody owns ever reaches us, and the CDN answers
// nearly every request.
import knownAs from "./known-as-seed.json";
import { ETFS, etfRows } from "./etfs";
import { FLAGS, SERIOUS, stageWords } from "./exchange-watch";
import { getWatch } from "./futures-days";
import { SAYS } from "./holdings/looks";
import type { Book, BookStock } from "./holdings/types";
import { getEtfDays, getIndexFile, getPayouts } from "./market-days";
import { getAllIndices } from "./market";
import { getScanData } from "./scan-data";

const FUND_KIND = { Shares: "Index funds", "Gold and silver": "Gold and silver", "Bonds and cash": "Bonds and cash", Abroad: "Shares abroad" } as const;
const one = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? +v.toFixed(1) : null);

export async function getBook(): Promise<Book | null> {
  const [data, watch, index, etfs, payouts] = await Promise.all([getScanData(), getWatch(), getIndexFile(), getEtfDays(), getPayouts()]);
  if (!data) return null;
  const nifty = index.rows["nifty-50"], stocks: Record<string, BookStock> = {};
  for (const e of etfRows(etfs, () => null, ETFS)) stocks[e.s] = { n: `${e.s} (${e.t})`, c: FUND_KIND[e.k], p: +e.price.toFixed(2), d: one(e.day), y: one(e.y1), e: null, fund: 1 };
  for (const r of Object.values(data.results.rows)) {
    if (r.p === null) continue;
    const w = (data.results.bySymbol[r.s] ?? []).filter((id) => id in SAYS), f = SERIOUS.flatMap((flag) => { const x = watch.rows[r.s]?.find((o) => o.f === flag); return x ? [[FLAGS[flag].short, stageWords(x)].filter(Boolean).join(", ")] : []; });
    stocks[r.s] = { n: r.n, c: r.sec, p: +r.p.toFixed(2), d: r.d === null ? null : +r.d.toFixed(2), y: one(r.r1y), e: one(r.ey), ...(w.length && { w }), ...(f.length && { f }) };
  }
  // Weeks for the years before the daily closes begin, then every day.
  const days: string[] = [], closes: number[] = [], put = (day: string, close: number | null | undefined) => { if (close) { days.push(day); closes.push(Math.round(close)); } };
  index.weeks.forEach((d, i) => { if (d < index.days[0]) put(d, nifty?.w[i]); });
  index.days.forEach((d, i) => put(d, nifty?.d[i]));
  // NSE's own file comes in the evening. Until then the Nifty would be a day behind the shares it is compared with.
  const at = new Date(data.snap.asOf + 19_800_000).toISOString().slice(0, 10);
  if (days.length && at > days.at(-1)!) put(at, (await getAllIndices().catch(() => [])).find((x) => x.yahooSymbol === "^NSEI")?.lastPrice);
  return {
    at, stocks, nifty: { days, closes },
    payouts: payouts.rows, isin: knownAs.isin as Record<string, string>, was: knownAs.was as Record<string, string>,
  };
}
