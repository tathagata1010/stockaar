import { Tabbed } from "@/components/ui/Tabbed";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { MarketTabs } from "@/components/market/MarketTabs";
import { MOOD_DOT, MoodGauge } from "@/components/market/MoodGauge";
import { RecordTable } from "@/components/market/RecordTable";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { bandOf, MARKET, MOOD_BANDS } from "@/lib/index-days";
import { getIndexFile } from "@/lib/market-days";
import { dateOf, monthOf, moodView } from "@/lib/market-view";
import { cn } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Market Mood Today: Fear and Greed Index for Indian Stocks",
  description: "Is the Indian stock market fearful or greedy today? Five measures from NSE data, each shown and explained, with what the Nifty 500 did after every past reading. Free, no login.",
  alternates: { canonical: "/mood" },
});

export default async function MoodPage() {
  const file = await getIndexFile();
  const { now, history, monthAgo, yearAgo, record } = moodView(file);
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Market mood</h1>
        <p className="mt-1.5 text-sm t-mid">How fearful or greedy the market is, from what prices are doing<span className="sm:hidden">.</span><span className="max-sm:hidden"> rather than what people say. 0 is the most fearful, 100 the greediest.</span></p>
      </div>
      <MarketTabs active="mood" />
      {!now ? <Preparing what="readings" /> : (
        <>
          <section className="card grid gap-8 p-5 sm:p-7 lg:grid-cols-[320px_1fr] lg:gap-12">
            <div className="flex flex-col items-center">
              <MoodGauge score={now.score} was={monthAgo} />
              <dl className="mt-2 grid w-full max-w-[320px] grid-cols-3 gap-2 text-center text-sm">
                {([["Last week", history.at(-2)?.mood.score], ["A month ago", monthAgo], ["A year ago", yearAgo]] as const).map(([label, v]) => (
                  <div key={label}><dt className="t-caption">{label}</dt><dd className="mt-0.5 inline-flex items-center gap-1.5 font-medium tabular-nums">{v == null ? "—" : <><span aria-hidden className={cn("h-2 w-2 rounded-full", MOOD_DOT[bandOf(v).id])} />{v}</>}</dd></div>
                ))}
              </dl>
            </div>
            <div>
              <h2 className="t-h2">What makes up the score</h2>
              <ul className="mt-3 divide-y divide-hairline">
                {now.parts.map((p) => (
                  <li key={p.id} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[1fr_200px] sm:items-center">
                    <div><p className="text-[15px] font-medium">{p.name}</p><p className="text-sm t-mid">{p.says}</p></div>
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="relative h-2 flex-1 rounded-full bg-bg-2"><span className="slide-in absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg" style={{ left: `${Math.max(1, Math.min(99, p.score))}%` }} /></span>
                      <span className="w-24 text-right text-sm tabular-nums"><span className="font-medium">{p.score}</span> <span className="t-muted">{bandOf(p.score).name.toLowerCase()}</span></span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <p className="mt-2 t-caption">Prices up to {dateOf(file.days.at(-1)!)}, from NSE. Each measure is ranked against its own past two years; the score is their plain average.</p>

          <div className="mt-8">
            <Tabbed label="Look closer" items={[
              { id: "past", label: "Mood over the years", content: <div className="grid gap-4 lg:grid-cols-2">
              <div className="card p-4"><h3 className="t-h3">Mood, 0 to 100</h3><p className="mb-3 mt-0.5 text-sm t-mid">Today is greedier than {Math.round((history.filter((h) => h.mood.score < now.score).length / history.length) * 100)}% of the weeks since {monthOf(history[0].week)}</p><HistoryChart filled middle={50} domain={[0, 100]} points={history.map((h) => ({ t: Date.parse(h.week), mood: h.mood.score }))} series={[{ key: "mood", label: "Mood", tone: "brand" }]} /></div>
              <div className="card p-4"><h3 className="t-h3">Nifty 500</h3><p className="mb-3 mt-0.5 text-sm t-mid">₹100 at the start of this chart is now ₹{Math.round(((file.rows[MARKET].w[history.at(-1)!.i] ?? 0) / (file.rows[MARKET].w[history[0].i] || 1)) * 100).toLocaleString("en-IN")}, before dividends</p><HistoryChart points={history.map((h) => ({ t: Date.parse(h.week), nifty: Math.round(file.rows[MARKET].w[h.i] ?? 0) }))} series={[{ key: "nifty", label: "Nifty 500", tone: "muted" }]} /></div>
            </div> },
              ...(record.any ? [{ id: "next", label: "What came next, after each mood", content: (
                <>
                  <p className="mb-4 max-w-3xl text-sm t-mid">People often say to buy when others are fearful. Here is what the Nifty 500 did in the three months after each kind of reading.</p>
              <RecordTable kind="Mood" share="Market rose" unit="Weeks" any={record.any} rows={MOOD_BANDS.map((b) => ({ id: b.id, label: b.name, record: record.by[b.id], now: b.id === bandOf(now.score).id }))} />
              <p className="mt-2 max-w-3xl t-caption">Every week from {monthOf(record.from)} to {monthOf(record.to)}. The score of each week uses only what was known then. Nearby weeks overlap, so this is fewer separate cases than it looks. Dividends are left out.</p>
                </>
              ) }] : []),
            ]} />
          </div>
        </>
      )}
      <PageFooter page="mood" />
    </main>
  );
}
