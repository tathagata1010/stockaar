import Link from "next/link";
import { Suspense } from "react";
import { getSectorPerformance } from "@/lib/sectors";
import { Faces, MoveBar } from "@/components/ui/Visuals";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { Delta, ScorePill } from "@/components/ui/StockCells";
import type { UniverseRow } from "@/lib/universe";
import { cn, formatCompactINR, formatPct } from "@/lib/utils";
import { ArrowUpRight, ArrowDownRight, Layers, TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export const metadata = preview({
  title: "NSE Sectors: Which Industries Are Moving",
  description: "How each NSE sector moved today, with its best and worst stock: IT, banks, pharma, auto, FMCG, energy and more.",
  alternates: { canonical: "/sectors" },
  keywords: ["NSE sector performance", "Indian market sectors", "sector heatmap India"],
});

export default function SectorsPage() {
  return (
    <AppShell>
      <section className="page-head">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="t-hero">
              Sectors
            </h1>
            <p className="mt-1 text-sm t-mid">
              Average move of the stocks covered in each sector, with its best and worst performer.
            </p>
          </div>
          <Suspense fallback={<HeroStatsSkeleton />}>
            <HeroStats />
          </Suspense>
        </div>
      </section>

      <MarketTabs active="sectors" />
      <Suspense fallback={<SectorsGridSkeleton />}>
        <SectorsGrid />
      </Suspense>

      <PageFooter page="sectors" />
    </AppShell>
  );
}

async function HeroStats() {
  const sectors = await getSectorPerformance();
  const upCount = sectors.filter((s) => s.avgChangePct >= 0).length;
  return (
    <p className="text-sm t-mid">{sectors.length > 0 && `${upCount} of ${sectors.length} sectors are up`}</p>
  );
}

function HeroStatsSkeleton() {
  return (
    <div className="flex gap-3">
      <SectionSkeleton h={70} w={90} />
      <SectionSkeleton h={70} w={90} />
    </div>
  );
}

async function SectorsGrid() {
  const sectors = await getSectorPerformance();
  if (!sectors.length) return <Preparing what="sectors" />;
  const most = Math.max(...sectors.map((s) => Math.abs(s.avgChangePct)), 0.01);
  return (
    <div className="overflow-x-auto card">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Sector</th><th scope="col">Average move</th><th scope="col">Best today</th><th scope="col">Worst today</th>
            <th scope="col">Average score</th><th scope="col">Market cap</th><th scope="col">Stocks</th>
          </tr>
        </thead>
        <tbody>
          {sectors.map((s) => (
            <tr key={s.sector}>
              <td><Link href={`/sectors/${encodeURIComponent(s.sector)}`} className="flex items-center gap-3 font-medium hover:underline"><Faces symbols={[...s.rows].sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0)).slice(0, 3).map((r) => r.entry.symbol)} className="w-[72px]" />{s.sector}</Link></td>
              <td><span className="flex items-center justify-end gap-3"><MoveBar value={s.avgChangePct} most={most} className="hidden w-28 sm:block" /><Delta value={s.avgChangePct} className="w-16 font-medium" /></span></td>
              <td><Mover row={s.topGainer} /></td>
              <td><Mover row={s.topLoser} /></td>
              <td><ScorePill score={s.avgScore === null ? null : Math.round(s.avgScore)} /></td>
              <td>{formatCompactINR(s.totalMarketCap)}</td>
              <td>{s.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Mover({ row }: { row: UniverseRow | null }) {
  if (!row) return <span className="t-muted">—</span>;
  return (
    <Link prefetch={false} href={`/stock/${row.entry.symbol}`} className="hover:underline">
      {row.entry.symbol} <Delta value={row.quote?.changePct} />
    </Link>
  );
}

function SectorsGridSkeleton() {
  return (
    <section className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <SectionSkeleton key={i} h={180} />
      ))}
    </section>
  );
}


function SectionSkeleton({ h = 256, w }: { h?: number; w?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h, width: w }} />;
}
