import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { SinceLastVisit } from "@/components/dashboard/SinceLastVisit";
import { Preparing } from "@/components/scans/Preparing";
import { Delta } from "@/components/ui/StockCells";
import { isMarketOpen } from "@/lib/constants";
import { INDICES, getAllIndices, getTopMovers } from "@/lib/market";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";
import { getSectorPerformance } from "@/lib/sectors";
import { cn, formatINR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Indian Stock Market Today: Nifty, Sensex, Gainers and Losers",
  description: "Nifty 50, Sensex and Bank Nifty with market breadth, top gainers and losers, sector moves and the scans that changed today.",
  alternates: { canonical: "/dashboard" },
};

const HIGHLIGHTS = ["fresh-52-week-highs", "volume-surge", "six-month-breakouts", "growth-with-momentum", "quality-on-a-dip", "in-a-downtrend"];

export default function DashboardPage() {
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  return (
    <main>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="t-hero">Market today</h1>
        <p className="text-sm t-muted">{today}. {isMarketOpen() ? "Market open until 3:30 pm." : "Market closed. Last traded prices."}</p>
      </div>

      <Suspense fallback={<div className="mt-5 h-24 rounded-lg shimmer" />}><Indices /></Suspense>
      <Suspense fallback={null}><Since /></Suspense>

      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[1.35fr_1fr]">
        <section>
          <SectionHead title="Scans worth a look" href="/scans" link="All scans" />
          <Suspense fallback={<div className="h-80 rounded-lg shimmer" />}><ScanHighlights /></Suspense>
        </section>
        <section>
          <SectionHead title="How broad is the move?" href="/market" link="Market health" />
          <Suspense fallback={<div className="h-80 rounded-lg shimmer" />}><Breadth /></Suspense>
        </section>
      </div>

      <Suspense fallback={<div className="mt-10 h-80 rounded-lg shimmer" />}><Movers /></Suspense>

      <section className="mt-12">
        <SectionHead title="Sectors" href="/map" link="Market map" />
        <Suspense fallback={<div className="h-64 rounded-lg shimmer" />}><Sectors /></Suspense>
      </section>

      <PageFooter kind="market" page="dashboard" />
    </main>
  );
}

function SectionHead({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="t-h2">{title}</h2>
      {href && <Link href={href} className="text-sm t-mid underline-offset-4 hover:underline">{link}</Link>}
    </div>
  );
}

async function Indices() {
  const indices = await getAllIndices();
  if (!indices.length) return <p className="mt-5 text-sm t-muted">Index prices are unavailable right now.</p>;
  return (
    <ul className="mt-5 grid grid-cols-1 divide-y divide-border border-y border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {indices.map((i) => {
        const slug = INDICES.find((m) => m.yahooSymbol === i.yahooSymbol)?.slug;
        return (
          <li key={i.yahooSymbol}>
            <Link href={`/indices/${slug}`} className="flex items-baseline justify-between gap-3 py-3 hover:bg-bg-2 sm:block sm:px-5 sm:py-4">
              <span className="text-sm t-mid">{i.name}</span>
              <span className="flex items-baseline gap-2.5 sm:mt-1">
                <span className="text-xl font-semibold tabular-nums sm:text-2xl">{i.lastPrice.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</span>
                <Delta value={i.changePct} className="text-sm" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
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
  const { byScan, rows } = data.results;
  return (
    <ul className="border-t border-border">
      {HIGHLIGHTS.map((id) => {
        const scan = findScan(id)!;
        const symbols = [...byScan[id]].sort((a, b) => (rows[b].mc ?? 0) - (rows[a].mc ?? 0));
        return (
          <li key={id} className="border-b border-hairline">
            <Link href={`/scans/${id}`} className="flex items-center gap-4 py-3 hover:bg-bg-2">
              <span className="w-10 shrink-0 text-right text-xl font-semibold tabular-nums">{symbols.length}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{scan.name}</span>
                <span className="block truncate text-sm t-muted">
                  {symbols.length ? symbols.slice(0, 3).map((s) => rows[s].n).join(", ") : "No matches right now"}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 t-muted" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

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
            <div aria-hidden className="relative mt-1.5 h-1.5 bg-border">
              <div className="h-full bg-brand" style={{ width: `${b.pct}%` }} />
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
    <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
      {([["Top gainers", gainers], ["Top losers", losers]] as const).map(([title, items]) => (
        <section key={title}>
          <SectionHead title={title} href="/hot-stocks" link="All movers" />
          {items.length === 0 ? (
            <p className="text-sm t-muted">Prices are unavailable right now.</p>
          ) : (
            <ul className="border-t border-border">
              {items.map((q) => {
                const meta = SYMBOL_META_BY_SYMBOL[q.symbol];
                return (
                  <li key={q.symbol} className="border-b border-hairline">
                    <Link prefetch={false} href={`/stock/${q.symbol}`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-bg-2">
                      <StockLogo symbol={q.symbol} sector={meta?.sector} size="xs" />
                      <span className="min-w-0 flex-1 truncate font-medium">{meta?.name ?? q.symbol}</span>
                      <span className="tabular-nums">{formatINR(q.lastPrice)}</span>
                      <Delta value={q.changePct} className="w-16 text-right" />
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
                <span className={cn("absolute inset-y-0.5", up ? "bg-accent" : "bg-danger")} style={up ? { left: "50%", width: `${w}%` } : { right: "50%", width: `${w}%` }} />
              </span>
              <Delta value={s.avgChangePct} className="text-right" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
