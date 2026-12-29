import Link from "next/link";
import { FuturesMap } from "@/components/futures/FuturesMap";
import { Losses } from "@/components/futures/Losses";
import { Strikes } from "@/components/futures/Strikes";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { MoreItems } from "@/components/ui/More";
import { Panel } from "@/components/ui/Panel";
import { Delta } from "@/components/ui/StockCells";
import { Tabbed } from "@/components/ui/Tabbed";
import { INDEX_NAMES, MOVES } from "@/lib/futures";
import { getFutures } from "@/lib/futures-days";
import { spansOf, strongest } from "@/lib/futures-view";
import { dateOf } from "@/lib/market-view";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Futures and Options in Plain Words: Long Build-Up, Short Covering, Nifty Range",
  description: "Which stocks are drawing new buyers or new sellers in futures (long build-up, short build-up, short covering, long unwinding), and where Nifty options are piled up. From NSE's daily file. Free, no login.",
  alternates: { canonical: "/futures" },
});

const num = (n: number) => n.toLocaleString("en-IN");
export default async function FuturesPage() {
  const file = await getFutures(), spans = spansOf(file), week = spans.find((s) => s.id === "week") ?? spans[0];
  const names = Object.fromEntries(Object.keys(file.oi).map((s) => [s, SYMBOL_META_BY_SYMBOL[s]?.name ?? s]));
  const lists = MOVES.map((m) => ({ ...m, rows: strongest(week.rows, m.id) })), top = lists.reduce((a, b) => (b.rows.length > a.rows.length ? b : a)), up = week.rows.filter((r) => r.p >= 0).length;
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Futures and options, in plain words</h1>
        <p className="mt-1.5 text-sm t-mid">Traders in futures must pick a side.<span className="max-sm:hidden"> Price and open contracts together show whether they are arriving or leaving.</span><span className="sm:hidden"> See whether they are arriving or leaving.</span></p>
      </div>
      <MarketTabs active="futures" />
      <p className="mb-5 max-w-3xl text-lg leading-relaxed">Over the past week, {up} of {week.rows.length} stocks with futures rose. The largest group is &ldquo;{top.name.toLowerCase()}&rdquo;, with {top.rows.length}: {top.means.split(": ")[1]}.</p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Who is arriving, who is leaving" lead="Every stock with futures, by what its price and its open contracts did">
          <FuturesMap spans={spans} names={names} />
        </Panel>
        <div className="grid content-start gap-4">
          <Panel title="Where options are piled up" lead="Many traders read the tallest bars as a ceiling and a floor" note="Options for the next monthly expiry, at the last close. Sellers of these options lose if the index goes past them, which is why people watch these levels. They are often broken, and we have not measured how often.">
            <Tabbed label="Index" items={Object.entries(file.chains).sort(([a], [b]) => Object.keys(INDEX_NAMES).indexOf(a) - Object.keys(INDEX_NAMES).indexOf(b)).map(([s, c]) => ({ id: s.toLowerCase(), label: INDEX_NAMES[s], content: (
              <>
                <p className="mb-3 text-sm">Most puts below at <strong className="font-semibold tabular-nums">{num(file.ranges[s].lo)}</strong>, most calls above at <strong className="font-semibold tabular-nums">{num(file.ranges[s].hi)}</strong>, for {dateOf(c.e)}.</p>
                <Strikes name={INDEX_NAMES[s]} at={c.at} rows={c.rows} lo={file.ranges[s].lo} hi={file.ranges[s].hi} />
              </>
            ) }))} />
          </Panel>
          <Losses />
        </div>
      </div>
      <section aria-labelledby="lists" className="mt-8">
        <h2 id="lists" className="t-h2 mb-3">The clearest moves of the week</h2>
        <Tabbed label="Move" items={lists.filter((l) => l.rows.length).map((l) => ({ id: l.id, label: l.name, count: l.rows.length, content: (
          <>
            <p className="mb-3 max-w-3xl text-sm t-mid">{l.means}.</p>
            <MoreItems first={9} className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {l.rows.map((r) => (
                <li key={r.s} className="border-b border-hairline"><Link href={`/stock/${encodeURIComponent(r.s)}#futures`} className="flex items-center gap-3 py-2.5">
                  <StockLogo symbol={r.s} size="sm" /><span className="min-w-0 flex-1 truncate text-sm font-medium">{names[r.s]}</span>
                  <span className="text-right text-sm leading-tight"><Delta value={r.p} /><span className="block text-xs tabular-nums t-muted">contracts {r.o >= 0 ? "+" : "−"}{Math.abs(r.o).toFixed(1)}%</span></span>
                </Link></li>
              ))}
            </MoreItems>
          </>
        ) }))} />
      </section>
      <p className="mt-3 t-caption">From NSE&rsquo;s file for {dateOf(file.days.at(-1)!)}. Open contracts are counted in shares, over all expiry dates.</p>
      <PageFooter page="futures" />
    </main>
  );
}
