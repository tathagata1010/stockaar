import { Tabbed } from "@/components/ui/Tabbed";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { StockLogo } from "@/components/StockLogo";
import { crore, FundRow } from "@/components/funds/bits";
import { Panel } from "@/components/ui/Panel";
import { getFundBook } from "@/lib/funds/data";
import { asSlim } from "@/lib/funds/slim";
import type { Fund } from "@/lib/funds/types";
import { costOf } from "@/lib/funds/view";
import { LazyMount } from "@/components/LazyMount";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PlaceBar } from "@/components/market/PlaceBar";
import { NewsSection } from "@/components/NewsSection";
import { PageFooter } from "@/components/PageFooter";
import { PriceChart } from "@/components/PriceChart";
import { ScanTable } from "@/components/scans/ScanTable";
import { LiveDelta, LiveLevel, PricesAt } from "@/components/anim/Live";
import { Delta } from "@/components/ui/StockCells";
import { etfRows } from "@/lib/etfs";
import { change, MARKET, PE_FROM, priceBand, PRICE_WORDS, QUADRANTS, returnsOf, valuation, type IndexFile } from "@/lib/index-days";
import { fileSlug, movedTo } from "@/lib/index-links";
import { membersOf } from "@/lib/index-members";
import { findIndexBySlug, getIndex, INDICES } from "@/lib/market";
import { getEtfDays, getIndexFile } from "@/lib/market-days";
import { dateOf, monthOf, rotationView } from "@/lib/market-view";
import { getScanData } from "@/lib/scan-data";
import { cn, formatPct } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

/** An index can be live (from Yahoo), in NSE's daily file, or both. */
async function find(slug: string) {
  const file = await getIndexFile();
  const live = findIndexBySlug(slug), key = fileSlug(slug);
  const row = file.rows[key];
  return live || row ? { file, live, key, row, name: row?.n ?? live!.name } : null;
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const found = await find(slug);
  if (!found) return { title: "Index not found", robots: { index: false } };
  const title = `${found.name}: Stocks, Returns and P/E Today`;
  const n = membersOf(found.key).length;
  const description = `${found.name} level, returns and P/E against its own past${n ? `, with all ${n} stocks inside it` : ""} and the ETFs that track it. Free, no login.`;
  return { title, description, alternates: { canonical: `/indices/${slug}` }, openGraph: { title, description, url: `/indices/${slug}`, type: "website" } };
}

const ABOUT: Record<string, string> = {
  "nifty-50": "The 50 largest and most traded companies on NSE",
  sensex: "30 large companies on BSE",
  "bank-nifty": "The largest banks on NSE",
  "nifty-500": "The 500 largest companies, about nine-tenths of the market's value",
};
const GROUP: Record<string, string> = { Main: "A broad index", Sectors: "A sector index", Themes: "A theme index", Styles: "A strategy index: stocks picked by a rule" };

export default async function IndexDetailPage({ params }: Props) {
  const { slug } = await params;
  const moved = movedTo(slug);
  if (moved) permanentRedirect(moved);
  const found = await find(slug);
  if (!found) notFound();
  const { file, live, key, row, name } = found;
  const inside = membersOf(key).length;
  const tracked = row ? (await getFundBook()).tracks.get(key) : undefined;
  const funds = row ? etfRows(await getEtfDays(), (s) => (file.rows[s] ? returnsOf(file, s).y1 : null)).filter((f) => f.index === key || f.t === name) : [];
  return (
    <main>
      <MarketTabs active="indices" />
      <div className="page-head">
        <h1 className="t-hero">{name}</h1>
        <p className="mt-1.5 text-sm t-mid">{ABOUT[slug] ?? (row ? GROUP[row.g] : "Indian market index")}</p>
        <div className="mt-4">
          {live ? <Suspense fallback={<div className="h-9 w-56 rounded shimmer" />}><LivePrice name={live.name} yahooSymbol={live.yahooSymbol} /></Suspense> : row && <Closing file={file} slug={key} />}
        </div>
      </div>

      {row && <Returns file={file} slug={key} name={name} />}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Chart" className="min-w-0"><PriceChart historyPath={`/api/indices/${slug}/history`} live={!!live} /></section>
        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {live && <Suspense fallback={<div className="h-52 rounded-lg shimmer" />}><LiveRange name={live.name} yahooSymbol={live.yahooSymbol} /></Suspense>}
          <Suspense fallback={<div className="h-52 rounded-lg shimmer" />}><Pulled slug={key} /></Suspense>
        </div>
      </div>

      <div className="mt-8">
        <Tabbed label={`More about ${name}`} items={[
          ...(inside ? [{ id: "stocks", label: "Stocks in it", count: inside, content: <Suspense fallback={<div className="h-96 rounded-lg shimmer" />}><Members slug={key} /></Suspense> }] : []),
          ...(row ? [{ id: "value", label: "Is it expensive?", content: <Price file={file} slug={key} name={name} /> }] : []),
          ...(funds.length ? [{ id: "etfs", label: "ETFs that track it", count: funds.length, content: <Trackers funds={funds} /> }] : []),
          ...(tracked && tracked.funds.length ? [{ id: "funds", label: "Funds that copy it", count: tracked.funds.length, content: <Copies funds={tracked.funds} slug={key} name={name} /> }] : []),
          ...(live ? [{ id: "news", label: "News", content: <LazyMount minHeight={320}><Suspense fallback={<div className="h-72 rounded-lg shimmer" />}><NewsSection symbol={live.name} exchange="NSE" limit={6} /></Suspense></LazyMount> }] : []),
        ]} />
      </div>
      <PageFooter page="indices" />
    </main>
  );
}

const level = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

function Big({ value, move, note }: { value: number; move: React.ReactNode; note: string }) {
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3"><span className="text-3xl font-semibold tabular-nums">{level(value)}</span>{move}</p>
      <p className="mt-0.5 t-caption">{note}</p>
    </>
  );
}
async function LivePrice({ name, yahooSymbol }: { name: string; yahooSymbol: string }) {
  const q = await getIndex(name, yahooSymbol);
  if (!q) return <p className="text-sm t-muted">The live level did not load.</p>;
  const slug = INDICES.find((i) => i.yahooSymbol === yahooSymbol)?.slug ?? "";
  return <><LiveLevel slug={slug} price={q.lastPrice} pct={q.changePct} /><p className="mt-0.5 t-caption"><PricesAt>May be 15 minutes late</PricesAt></p></>;
}
async function LiveRange({ name, yahooSymbol }: { name: string; yahooSymbol: string }) {
  const q = await getIndex(name, yahooSymbol);
  if (!q) return null;
  return (
    <Panel title="Where it stands" lead={q.fiftyTwoWeekHigh > 0 ? `${((1 - q.lastPrice / q.fiftyTwoWeekHigh) * 100).toFixed(1)}% under its high of the past year` : undefined}>
      <Between label="Today" low={q.dayLow} high={q.dayHigh} now={q.lastPrice} />
      <Between label="Past year" low={q.fiftyTwoWeekLow} high={q.fiftyTwoWeekHigh} now={q.lastPrice} />
    </Panel>
  );
}
function Between({ label, low, high, now }: { label: string; low: number; high: number; now: number }) {
  if (!(high > low)) return null;
  const at = Math.max(0, Math.min(100, ((now - low) / (high - low)) * 100));
  return (
    <div className="mt-5 first:mt-0">
      <p className="text-sm t-mid">{label}</p>
      <div aria-hidden className="relative my-2.5 h-2 rounded-full bg-bg-2"><span className="slide-in absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-card bg-mark" style={{ left: `${at}%` }} /></div>
      <p className="flex justify-between text-xs tabular-nums t-muted"><span>Low {level(low)}</span><span>High {level(high)}</span></p>
    </div>
  );
}
/** The members that moved most in the latest session, both ways. */
async function Pulled({ slug }: { slug: string }) {
  const data = await getScanData();
  const rows = membersOf(slug).flatMap((s) => { const r = data?.results.rows[s]; return r?.d ? [r] : []; });
  if (rows.length < 4) return null;
  const most = rows.sort((a, b) => Math.abs(b.d!) - Math.abs(a.d!)).slice(0, 4).sort((a, b) => b.d! - a.d!);
  return (
    <Panel title="Moved most inside it">
      <ul className="-my-1 divide-y divide-hairline text-sm">{most.map((r) => <li key={r.s}><Link prefetch={false} href={`/stock/${encodeURIComponent(r.s)}`} className="flex items-center gap-2.5 py-2 hover:underline"><StockLogo symbol={r.s} size="xs" /><span className="min-w-0 flex-1 truncate">{r.n}</span><LiveDelta symbol={r.s} value={r.d} /></Link></li>)}</ul>
    </Panel>
  );
}
function Closing({ file, slug }: { file: IndexFile; slug: string }) {
  const d = file.rows[slug].d;
  const now = d.at(-1);
  return now ? <Big value={now} note={`Close of ${dateOf(file.days.at(-1)!)}`} move={<Delta value={change(d, 1)} className="font-medium" />} /> : null;
}

function Returns({ file, slug, name }: { file: IndexFile; slug: string; name: string }) {
  const r = returnsOf(file, slug), m = returnsOf(file, MARKET), w = file.rows[slug].w;
  /** Yearly rate over whole years of weekly closes. */
  const rate = (closes: (number | null)[], years: number) => { const c = change(closes, years * 52); return c === null ? null : ((1 + c / 100) ** (1 / years) - 1) * 100; };
  const mw = file.rows[MARKET]?.w ?? [];
  const cells = [["1 week", r.w1, m.w1], ["1 month", r.m1, m.m1], ["3 months", r.m3, m.m3], ["6 months", r.m6, m.m6], ["1 year", r.y1, m.y1], ["3 years, a year", rate(w, 3), rate(mw, 3)], ["5 years, a year", rate(w, 5), rate(mw, 5)]] as const;
  const spot = Object.values(rotationView(file).spots).flat().find((s) => s.slug === slug);
  return (
    <section aria-labelledby="returns">
      <h2 id="returns" className="sr-only">Returns</h2>
      <dl className="card grid grid-cols-2 gap-px overflow-hidden bg-hairline sm:grid-cols-4 lg:grid-cols-7 max-lg:[&>:last-child]:col-span-2">
        {cells.map(([label, v, market]) => (
          <div key={label} className="bg-card px-4 py-3">
            <dt className="t-label">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold"><Delta value={v} /></dd>
            {slug !== MARKET && <dd className="t-caption">Nifty 500 {market === null ? "—" : formatPct(market)}</dd>}
          </div>
        ))}
      </dl>
      {spot && <p className="mt-3 text-sm t-mid">On the <Link href={`/rotation${file.rows[slug].g === "Themes" ? "?show=themes" : ""}`} className="text-fg underline underline-offset-4">rotation map</Link>, {name} is {QUADRANTS.find((q) => q.id === spot.at)!.name.toLowerCase()}: {QUADRANTS.find((q) => q.id === spot.at)!.means.toLowerCase()}.</p>}
      {!spot && file.rows[slug].g === "Styles" && <p className="mt-3 max-w-3xl text-sm t-mid">Strategy indices are often built after the fact, from rules that would have worked. Their past looks better than most did in real life.</p>}
    </section>
  );
}

function Price({ file, slug, name }: { file: IndexFile; slug: string; name: string }) {
  const v = valuation(file, slug), { pe, now } = file.rows[slug];
  if (!v) return now.pe ? <p className="text-sm t-mid">P/E is {now.pe.toFixed(1)}. There is not enough history yet to say whether that is high for {name}.</p> : null;
  const points = file.weeks.flatMap((w, i) => (w >= PE_FROM && pe[i] ? [{ t: Date.parse(w), pe: pe[i]! }] : []));
  return (
    <>
      <p className="max-w-3xl text-sm t-mid">You pay ₹{v.pe.toFixed(1)} for each ₹1 of yearly profit. {PRICE_WORDS[priceBand(v.place)]}: it was cheaper on {v.place}% of the {v.weeks} weeks since {monthOf(PE_FROM)}.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="card p-5">
          <PlaceBar v={v} wide />
          <dl className="mt-5 divide-y divide-hairline text-sm">
            {([["P/E now", v.pe.toFixed(1)], ["Its usual P/E", v.mid.toFixed(1)], ["Price to book", v.pb?.toFixed(1) ?? "—"], ["Dividend yield", v.dy ? `${v.dy.toFixed(1)}%` : "—"]] as const).map(([k, x]) => <div key={k} className="flex justify-between py-2"><dt className="t-mid">{k}</dt><dd className="font-medium tabular-nums">{x}</dd></div>)}
          </dl>
        </div>
        <div className="card p-4"><h3 className="mb-2 t-label">P/E week by week, with its usual level</h3><HistoryChart filled middle={v.mid} points={points} series={[{ key: "pe", label: "P/E", tone: "brand" }]} /></div>
      </div>
    </>
  );
}

async function Members({ slug }: { slug: string }) {
  const symbols = membersOf(slug);
  if (!symbols.length) return null;
  const data = await getScanData();
  const rows = data ? symbols.flatMap((s) => data.results.rows[s] ?? []) : [];
  if (!rows.length) return <p className="text-sm t-muted">The list is being prepared. Please check back in a few minutes.</p>;
  const up = rows.filter((r) => (r.d ?? 0) > 0).length;
  return (
    <>
      <p className="mb-3 text-sm t-mid">{symbols.length} stocks{rows.length < symbols.length && `, ${rows.length} of them covered here`}. {up} rose in the latest session.</p>
      <ScanTable rows={rows} columns={["sp", "st", "p", "d", "r1m", "r3m", "r1y", "pe", "roe", "mc"]} sortBy="mc" filename={slug} />
    </>
  );
}

/** Index funds and ETFs measured against this index, the lowest charge first. */
function Copies({ funds, slug, name }: { funds: Fund[]; slug: string; name: string }) {
  const list = [...funds].sort((a, b) => (costOf(a) ?? 9) - (costOf(b) ?? 9) || (b.size ?? 0) - (a.size ?? 0)).slice(0, 6), costs = funds.flatMap((f) => costOf(f) ?? []);
  return (
    <div className="max-w-3xl">
      <p className="mb-3 text-sm t-mid">They all hold what is in the {name}, so the yearly charge is most of the difference{costs.length > 1 ? `: from ${Math.min(...costs).toFixed(2)}% to ${Math.max(...costs).toFixed(2)}%` : ""}.</p>
      <ul className="card divide-y divide-hairline px-3">{list.map((f) => <li key={f.id}><FundRow f={asSlim(f)} note={crore(f.size)} lead={costOf(f) === null ? "–" : `${costOf(f)!.toFixed(2)}%`} /></li>)}</ul>
      <p className="mt-2 text-sm"><Link href={funds.length > 1 ? `/funds/find?track=${slug}&sort=cost` : "/funds#index"} className="inline-flex min-h-10 items-center underline underline-offset-4">{funds.length > 1 ? `All ${funds.length}, by cost or return` : "Funds by index"}</Link></p>
    </div>
  );
}

function Trackers({ funds }: { funds: ReturnType<typeof etfRows> }) {
  return (
    <>
      <p className="mb-3 text-sm t-mid">Most traded first. The more that trades, the easier it is to buy or sell near the fair price.</p>
      <div className="card max-w-3xl overflow-x-auto">
        <table className="data-table">
          <thead><tr><th scope="col">ETF</th><th scope="col">Price</th><th scope="col">1 year</th><th scope="col">Against the index</th><th scope="col">Traded a day</th></tr></thead>
          <tbody>{funds.slice(0, 10).map((f) => (
            <tr key={f.s}><td className="font-medium">{f.s}</td><td>₹{f.price.toFixed(2)}</td><td><Delta value={f.y1} /></td><td>{f.gap === null ? "—" : `${f.gap > 0 ? "+" : f.gap < 0 ? "−" : ""}${Math.abs(f.gap).toFixed(1)} pts`}</td><td>₹{(f.usual / 100).toLocaleString("en-IN", { maximumFractionDigits: f.usual < 1000 ? 2 : 0 })} cr</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-sm"><Link href="/etfs" className="underline underline-offset-4">All ETFs</Link></p>
    </>
  );
}
