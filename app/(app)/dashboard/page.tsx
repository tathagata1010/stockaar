import Link from "next/link";
import { Suspense } from "react";
import { DailyRow } from "@/components/desk/DailyRow";
import { YourDesk } from "@/components/desk/YourDesk";
import { MarketStrip } from "@/components/home/MarketStrip";
import { Sky, SkyWaiting } from "@/components/home/Sky";
import { NewYear } from "@/components/newyear/NewYear";
import { Tabbed } from "@/components/ui/Tabbed";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { SinceLastVisit } from "@/components/dashboard/SinceLastVisit";
import { Preparing } from "@/components/scans/Preparing";
import { ScanCard } from "@/components/scans/ScanCard";
import { LiveDelta, LivePrice, PricesAt } from "@/components/anim/Live";
import { Delta } from "@/components/ui/StockCells";
import { isMarketOpen } from "@/lib/constants";
import { QUADRANTS } from "@/lib/index-days";
import { indexHref } from "@/lib/index-links";
import { getAllIndices } from "@/lib/market";
import { getTopMovers } from "@/lib/movers";
import { getIndexFile } from "@/lib/market-days";
import { rotationView } from "@/lib/market-view";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";
import { getSectorPerformance } from "@/lib/sectors";
import { cn } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Indian Stock Market Today: Nifty and Sensex",
  description: "Nifty 50, Sensex and Bank Nifty with market breadth, top gainers and losers, sector moves and the scans that changed today.",
  alternates: { canonical: "/dashboard" },
});

const HIGHLIGHTS = ["fresh-52-week-highs", "volume-surge", "six-month-breakouts", "growth-with-momentum", "quality-on-a-dip", "in-a-downtrend"];

export default function DashboardPage() {
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const title = <><h1>Market today</h1><p className="sky-date">{today}</p></>;
  return (
    <main>
      <Suspense fallback={<SkyWaiting>{title}</SkyWaiting>}>
        <Sky note={<PricesAt>{isMarketOpen() ? "Market open until 3:30 pm" : "Market closed. Last traded prices"}</PricesAt>}>{title}</Sky>
      </Suspense>

      <Suspense fallback={null}><NewYear className="mt-5" /></Suspense>
      <DailyRow className="mt-5" />
      <div className="mt-5"><Suspense fallback={<div className="h-28 rounded-lg shimmer" />}><MarketStrip /></Suspense></div>
      <Suspense fallback={null}><Since /></Suspense>
      <YourDesk className="mt-8 scroll-mt-20" />

      <section className="mt-8">
        <SectionHead title="Scans worth a look" href="/scans" link="All scans" />
        <Suspense fallback={<div className="h-56 rounded-lg shimmer" />}><ScanHighlights /></Suspense>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 t-h2">Inside the market</h2>
        <Tabbed label="What to show" items={[
          { id: "movers", label: "Movers", content: <Suspense fallback={<div className="h-80 rounded-lg shimmer" />}><Movers /></Suspense> },
          { id: "rotation", label: "Where money is moving", content: <div className="card p-5"><SectionHead title="Sectors against the market" href="/rotation" link="Rotation map" /><Suspense fallback={<div className="h-56 rounded-lg shimmer" />}><Rotation /></Suspense></div> },
          { id: "breadth", label: "How broad is it", content: <div className="card p-5"><SectionHead title="How broad is the move?" href="/market" link="Market health" /><Suspense fallback={<div className="h-56 rounded-lg shimmer" />}><Breadth /></Suspense></div> },
          { id: "sectors", label: "Sectors today", content: <div className="card p-5"><SectionHead title="Sectors" href="/map" link="Market map" /><Suspense fallback={<div className="h-64 rounded-lg shimmer" />}><Sectors /></Suspense></div> },
        ]} />
      </section>

      <PageFooter page="dashboard" />
    </main>
  );
}

function SectionHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="t-h2">{title}</h2>
      {href && <Link href={href} className="hit text-sm t-mid underline-offset-4 hover:underline">{link}</Link>}
    </div>
  );
}

async function Since() {
  const rows = (await getAllIndices())
    .filter((i) => Number.isFinite(i.lastPrice) && i.lastPrice > 0)
    .map((i) => ({ symbol: i.yahooSymbol, label: i.name, price: i.lastPrice }));
  return rows.length ? <SinceLastVisit rows={rows} /> : null;
}

async function ScanHighlights() {
  const data = await getScanData();
  if (!data) return <Preparing />;
  return (
    <ul className="swipe grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {HIGHLIGHTS.slice(0, 4).map((id) => <li key={id}><ScanCard scan={findScan(id)!} data={data} /></li>)}
    </ul>
  );
}

/** Where the money is moving, in the words of the rotation map. */
async function Rotation() {
  const { spots } = rotationView(await getIndexFile());
  const short = (n: string) => n.replace(/^Nifty (India )?/, "");
  return (
    <dl className="space-y-3">
      {ROTATION.map(({ q, dot }) => {
        const list = spots.Sectors.filter((s) => s.at === q);
        return (
          <div key={q}>
            <dt className="flex items-center gap-2 text-sm font-medium"><span aria-hidden className={cn("h-2.5 w-2.5 rounded-full border-2", dot)} />{QUADRANTS.find((x) => x.id === q)!.name}</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {list.length ? list.slice(0, 6).map((s) => <Link key={s.slug} href={indexHref(s.slug)} className="chip hover:text-fg">{short(s.name)}{s.from && <span className="t-muted">new</span>}</Link>) : <span className="text-sm t-muted">None right now</span>}
              {list.length > 6 && <span className="text-sm t-muted">and {list.length - 6} more</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
const ROTATION = [
  { q: "leading", dot: "border-accent bg-accent" }, { q: "improving", dot: "border-accent" }, { q: "weakening", dot: "border-danger" }, { q: "lagging", dot: "border-danger bg-danger" },
] as const;

async function Breadth() {
  const data = await getScanData();
  if (!data) return <p className="text-sm t-muted">Breadth appears once the scans are ready.</p>;
  const rows = data.universe.filter((r) => r.quote);
  const tech = Object.values(data.snap.rows);
  const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
  const up = rows.filter((r) => r.quote!.changePct > 0).length;
  const withLong = tech.filter((t) => t.sma200 !== null);
  const withMid = tech.filter((t) => t.sma50 !== null);
  const bars = [
    { label: "Rose in the latest session", pct: share(up, rows.length) },
    { label: "Above their 50-day average", pct: share(withMid.filter((t) => t.close > t.sma50!).length, withMid.length) },
    { label: "Above their 200-day average", pct: share(withLong.filter((t) => t.close > t.sma200!).length, withLong.length) },
    { label: "Up over three months", pct: share(tech.filter((t) => (t.r3m ?? 0) > 0).length, tech.length) },
  ];
  const long = bars[2].pct;
  return (
    <div>
      <p className="text-sm t-mid">
        {long >= 60 ? "Most stocks are in a long-term uptrend, so strength is widely shared."
          : long >= 40 ? "The market is split. Stock-specific news matters more than the index."
          : "Fewer than half of stocks are above their long-term average, even if the index looks steady."}
      </p>
      <dl className="mt-5 space-y-4">
        {bars.map((b) => (
          <div key={b.label}>
            <div className="flex items-baseline justify-between text-sm"><dt>{b.label}</dt><dd className="font-semibold tabular-nums">{b.pct}%</dd></div>
            <div aria-hidden className="relative mt-1.5 h-2 rounded-full bg-bg-2">
              <div className="bar-in h-full rounded-full bg-d1" style={{ width: `${b.pct}%` }} />
              <div className="absolute -inset-y-0.5 left-1/2 w-px bg-muted" />
            </div>
          </div>
        ))}
      </dl>
      <p className="mt-4 t-caption">Share of {rows.length} stocks covered here. The line marks half.</p>
    </div>
  );
}

async function Movers() {
  const { gainers, losers } = await getTopMovers(5);
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {([["Top gainers", gainers], ["Top losers", losers]] as const).map(([title, items]) => (
        <section key={title} className="card p-5">
          <SectionHead title={title} href="/hot-stocks" link="All movers" />
          {items.length === 0 ? (
            <p className="text-sm t-muted">Prices are unavailable right now.</p>
          ) : (
            <ul>
              {items.map((q) => {
                const meta = SYMBOL_META_BY_SYMBOL[q.symbol];
                return (
                  <li key={q.symbol} className="border-t border-hairline">
                    <Link prefetch={false} href={`/stock/${q.symbol}`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-bg-2">
                      <StockLogo symbol={q.symbol} sector={meta?.sector} size="xs" />
                      <span className="min-w-0 flex-1 truncate font-medium">{meta?.name ?? q.symbol}</span>
                      <LivePrice symbol={q.symbol} value={q.lastPrice} />
                      <LiveDelta symbol={q.symbol} value={q.changePct} className="w-16 text-right" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

async function Sectors() {
  const sectors = (await getSectorPerformance()).filter((s) => s.sector !== "Other");
  if (!sectors.length) return <p className="text-sm t-muted">Sector moves appear once company data has loaded.</p>;
  const max = Math.max(0.5, ...sectors.map((s) => Math.abs(s.avgChangePct)));
  return (
    <ul className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
      {sectors.map((s) => {
        const w = (Math.abs(s.avgChangePct) / max) * 50;
        const up = s.avgChangePct >= 0;
        return (
          <li key={s.sector} className="border-b border-hairline">
            <Link href={`/sectors/${encodeURIComponent(s.sector)}`} className="grid grid-cols-[1fr_96px_60px] items-center gap-3 py-2 text-sm hover:bg-bg-2">
              <span className="truncate">{s.sector}</span>
              <span aria-hidden className="relative h-2.5">
                <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
                <span className={cn("bar-in absolute inset-y-0.5", up ? "bg-accent" : "from-right bg-danger")} style={up ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
              </span>
              <Delta value={s.avgChangePct} className="text-right" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
