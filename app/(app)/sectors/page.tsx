import Link from "next/link";
import { Suspense } from "react";
import { getSectorPerformance } from "@/lib/sectors";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { Delta, ScorePill } from "@/components/ui/StockCells";
import type { UniverseRow } from "@/lib/universe";
import { cn, formatCompactINR, formatPct } from "@/lib/utils";
import { ArrowUpRight, ArrowDownRight, Layers, TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export const metadata = {
  title: "NSE Sectors: Which Industries Are Moving",
  description: "Live sector performance across the Indian market — IT, Banks, Pharma, Auto, FMCG, Energy and more. Heatmap view.",
  alternates: { canonical: "/sectors" },
  keywords: ["NSE sector performance", "Indian market sectors", "sector heatmap India"],
};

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

      <Suspense fallback={<SectorsGridSkeleton />}>
        <SectorsGrid />
      </Suspense>

      <PageFooter kind="market" page="sectors" />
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
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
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
              <td><Link href={`/sectors/${encodeURIComponent(s.sector)}`} className="font-medium hover:underline">{s.sector}</Link></td>
              <td><Delta value={s.avgChangePct} /></td>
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
  return <div className="shimmer rounded-2xl" style={{ height: h, width: w }} />;
}
