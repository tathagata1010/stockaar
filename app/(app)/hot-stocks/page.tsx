import { Suspense } from "react";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { Regroup } from "@/components/anim/Regroup";
import { moversOf } from "@/lib/regroup";
import { getScanData } from "@/lib/scan-data";
import { Preparing } from "@/components/scans/Preparing";
import { StockGrid } from "@/components/StockGrid";
import { slimRow } from "@/lib/slim-row";
import { PageFooter } from "@/components/PageFooter";
import { InPageSearch } from "@/components/InPageSearch";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { LazyMount } from "@/components/LazyMount";
import { EmptySearchResult } from "@/components/empty/EmptySearchResult";
import { TrendingUp, TrendingDown, Target, Trophy } from "lucide-react";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export const metadata = preview({
  title: "Top Gainers, Losers and 52-Week Highs on NSE",
  description: "Biggest gainers and losers on NSE, with stocks near their 52-week high or low and the highest fundamental scores.",
  alternates: { canonical: "/hot-stocks" },
  keywords: ["hot stocks today India", "trending stocks NSE", "stocks to watch India"],
});

export default function HotStocksPage(props: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<HotShell loading />}>
      <HotInner searchParamsPromise={props.searchParams} />
    </Suspense>
  );
}

function matchRow(r: UniverseRow, q: string): boolean {
  if (!q) return true;
  const n = q.toLowerCase();
  return (
    r.entry.symbol.toLowerCase().includes(n) ||
    r.entry.name.toLowerCase().includes(n) ||
    (r.entry.sector?.toLowerCase().includes(n) ?? false)
  );
}

async function HotInner({ searchParamsPromise }: { searchParamsPromise: Promise<{ q?: string }> }) {
  const [universe, data, sp] = await Promise.all([getUniverse(), getScanData().catch(() => null), searchParamsPromise]);
  const query = (sp.q ?? "").trim();
  if (!universe.length) return <Preparing what="movers" />;
  const pool = query ? universe.filter((r) => matchRow(r, query)) : universe;

  const topGainers = [...pool]
    .filter((r) => r.quote && Math.abs(r.quote.changePct) <= 25)
    .sort((a, b) => b.quote!.changePct - a.quote!.changePct)
    .slice(0, 20);

  const topLosers = [...pool]
    .filter((r) => r.quote && Math.abs(r.quote.changePct) <= 25)
    .sort((a, b) => a.quote!.changePct - b.quote!.changePct)
    .slice(0, 20);

  const nearHigh = pool
    .filter((r) => r.rangePosition !== null && r.rangePosition > 85)
    .sort((a, b) => (b.rangePosition ?? 0) - (a.rangePosition ?? 0))
    .slice(0, 20);

  const nearLow = pool
    .filter((r) => r.rangePosition !== null && r.rangePosition < 15)
    .sort((a, b) => (a.rangePosition ?? 0) - (b.rangePosition ?? 0))
    .slice(0, 20);

  const highScores = pool
    .filter((r) => r.scorecard)
    .sort((a, b) => b.scorecard!.composite - a.scorecard!.composite)
    .slice(0, 20);

  const sections: TS[] = [
    { id: "gainers", label: "Gainers", icon: <TrendingUp className="h-3.5 w-3.5" />, badge: topGainers.length },
    { id: "losers", label: "Losers", icon: <TrendingDown className="h-3.5 w-3.5" />, badge: topLosers.length },
    { id: "near-high", label: "Near one-year high", icon: <Target className="h-3.5 w-3.5" />, badge: nearHigh.length },
    { id: "near-low", label: "Near one-year low", icon: <Target className="h-3.5 w-3.5" />, badge: nearLow.length },
    { id: "scores", label: "Highest scores", icon: <Trophy className="h-3.5 w-3.5" />, badge: highScores.length },
  ];

  const hero = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="t-hero">Movers</h1>
        <p className="mt-1 text-sm t-mid">The biggest moves today, and stocks near the top or bottom of their one-year range.</p>
      </div>
      <div className="w-full sm:w-72"><InPageSearch placeholder="Filter by name or sector" /></div>
      {!query && data && <section className="card w-full p-4 sm:p-5"><Regroup data={moversOf(Object.values(data.results.rows))} label="Over" hash="#price" /></section>}
    </div>
  );

  if (query && pool.length === 0) {
    return (
      <main>
        <div className="space-y-6">
          {hero}
          <EmptySearchResult query={query} noun="stocks" suggestions={["RELIANCE", "TCS", "HDFCBANK", "INFY"]} />
        </div>
        <PageFooter page="hot-stocks" />
      </main>
    );
  }

  return (
    <main>
      <StickyScrollLayout hero={hero} sections={sections}>
        <StickySection id="gainers">
          <SH title="Biggest gainers" icon={<TrendingUp className="h-4 w-4 text-accent" />} />
          <LazyMount minHeight={400}><StockGrid rows={topGainers.map(slimRow)} /></LazyMount>
        </StickySection>
        <StickySection id="losers">
          <SH title="Biggest losers" icon={<TrendingDown className="h-4 w-4 text-danger" />} />
          <LazyMount minHeight={400}><StockGrid rows={topLosers.map(slimRow)} /></LazyMount>
        </StickySection>
        <StickySection id="near-high">
          <SH title="Near one-year high" icon={<Target className="h-4 w-4 text-accent" />} />
          <LazyMount minHeight={400}><StockGrid rows={nearHigh.map(slimRow)} emptyText="No stock is near its one-year high right now." /></LazyMount>
        </StickySection>
        <StickySection id="near-low">
          <SH title="Near one-year low" icon={<Target className="h-4 w-4 text-danger" />} />
          <LazyMount minHeight={400}><StockGrid rows={nearLow.map(slimRow)} emptyText="No stock is near its one-year low right now." /></LazyMount>
        </StickySection>
        <StickySection id="scores">
          <SH title="Highest scores" icon={<Trophy className="h-4 w-4 text-brand" />} />
          <LazyMount minHeight={400}><StockGrid rows={highScores.map(slimRow)} showSignal /></LazyMount>
        </StickySection>
      </StickyScrollLayout>
      <PageFooter page="hot-stocks" />
    </main>
  );
}

function SH({ title }: { title: string; icon?: React.ReactNode }) {
  return <h2 className="mb-3 t-h2">{title}</h2>;
}

function HotShell({ loading }: { loading?: boolean }) {
  return (
    <main className="space-y-6">
      <div className="h-64 shimmer rounded-lg" />
      <div className="space-y-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 shimmer rounded-lg" />
        ))}
      </div>
      {loading && <span className="sr-only">Loading…</span>}
    </main>
  );
}
