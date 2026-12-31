import Link from "next/link";
import { Suspense } from "react";
import { getSectorPerformance } from "@/lib/sectors";
import { SectorTug } from "@/components/market/SectorTug";
import { getScanData } from "@/lib/scan-data";
import { tugOf } from "@/lib/sector-tug";
import { Faces, MoveBar } from "@/components/ui/Visuals";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { Delta, ScorePill } from "@/components/ui/StockCells";
import type { UniverseRow } from "@/lib/universe";
import { formatCompactINR } from "@/lib/utils";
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
              Who is winning the tug of war inside each one: the companies that fell, or those that rose.
            </p>
          </div>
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

async function SectorsGrid() {
  const [sectors, data] = await Promise.all([getSectorPerformance(), getScanData().catch(() => null)]), tug = data && tugOf(Object.values(data.results.rows));
  if (!sectors.length) return <Preparing what="sectors" />;
  const most = Math.max(...sectors.map((s) => Math.abs(s.avgChangePct)), 0.01);
  const table = (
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
  if (!tug) return table;
  return (
    <>
      <section className="card p-4 sm:p-5"><SectorTug tug={tug} /></section>
      <details className="group mt-4"><summary className="btn-ghost inline-flex cursor-pointer list-none">Best, worst and size of each, as a table</summary><div className="mt-3">{table}</div></details>
    </>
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
