import Link from "next/link";
import { LiveBreadth, LiveIndex, LivePlace } from "@/components/anim/Live";
import { getAllIndices, INDICES } from "@/lib/market";
import { bandOf } from "@/lib/index-days";
import { getIndexFile } from "@/lib/market-days";
import { moodView } from "@/lib/market-view";
import { getScanData } from "@/lib/scan-data";
import { cn } from "@/lib/utils";

const level = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 0 });

/** The three indices and how many stocks rose today, in one row under the home page's hero. */
export async function MarketStrip() {
  const [indices, data] = await Promise.all([getAllIndices().catch(() => []), getScanData().catch(() => null)]);
  const mood = moodView(await getIndexFile()).now;
  const rows = Object.values(data?.results.rows ?? {});
  const up = rows.filter((r) => (r.d ?? 0) > 0).length;
  const down = rows.filter((r) => (r.d ?? 0) < 0).length;
  if (!indices.length && !rows.length) return null;
  return (
    <section aria-label="The market now" className="swipe grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 max-sm:[&>*]:!basis-[62%]">
      {indices.map((q) => {
        const slug = INDICES.find((i) => i.yahooSymbol === q.yahooSymbol)?.slug;
        const span = q.fiftyTwoWeekHigh - q.fiftyTwoWeekLow;
        return (
          <Link key={q.yahooSymbol} href={slug ? `/indices/${slug}` : "/market"} className="card px-4 py-4">
            <div className="text-sm t-muted">{q.name}</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <LiveIndex slug={slug ?? ""} price={q.lastPrice} pct={q.changePct} />
            </div>
            {span > 0 && (
              <div className="mt-2.5" title={`52-week range ${level(q.fiftyTwoWeekLow)} to ${level(q.fiftyTwoWeekHigh)}`}>
                <div className="relative h-1.5 rounded-full bg-bg-2">
                  <LivePlace slug={slug ?? ""} price={q.lastPrice} low={q.fiftyTwoWeekLow} high={q.fiftyTwoWeekHigh} />
                </div>
                <div className="mt-1 flex justify-between text-[11px] t-muted"><span>52-week low</span><span>high</span></div>
              </div>
            )}
          </Link>
        );
      })}
      {up + down > 0 && (
        <Link href="/market" className="card px-4 py-4">
          <div className="text-sm t-muted">Stocks up today</div>
          <LiveBreadth up={up} down={down} />
        </Link>
      )}
      {mood && (
        <Link href="/mood" className="card px-4 py-4 md:max-lg:col-span-2">
          <div className="text-sm t-muted">Market mood</div>
          <div className="mt-0.5 flex items-baseline gap-2"><span className="text-xl font-semibold tabular-nums">{mood.score}</span><span className="text-sm t-mid">{bandOf(mood.score).name}</span></div>
          <div className="mt-2.5 flex h-1.5 gap-0.5" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <span key={i} className={cn("h-full flex-1 rounded-full", Math.min(4, Math.floor(mood.score / 20)) === i ? "bg-mark" : "bg-bg-2")} />)}</div>
          <div className="mt-1 flex justify-between text-[11px] t-muted"><span>Fear</span><span>Greed</span></div>
        </Link>
      )}
    </section>
  );
}
