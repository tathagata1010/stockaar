import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSector } from "@/lib/sectors";
import { ALL_SECTORS, type Sector } from "@/lib/nse-symbols";
import { Preparing } from "@/components/scans/Preparing";
import { StockTable } from "@/components/StockTable";
import { PageFooter } from "@/components/PageFooter";
import { Delta } from "@/components/ui/StockCells";
import { formatCompactINR } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export async function generateStaticParams() {
  return ALL_SECTORS.map((s) => ({ sector: s }));
}

export default async function SectorDetailPage(
  props: {
    params: Promise<{ sector: string }>;
  }
) {
  const params = await props.params;
  const decoded = decodeURIComponent(params.sector) as Sector;
  if (!ALL_SECTORS.includes(decoded)) notFound();

  return (
    <main>
      <Link href="/sectors" className="mb-4 inline-flex items-center gap-1.5 t-caption t-muted hover:text-brand">
        <ArrowLeft className="h-3.5 w-3.5" />
        All sectors
      </Link>

      <section className="page-head">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="t-hero">
              {decoded} stocks
            </h1>
            <Suspense fallback={<div className="mt-3 h-4 w-64 shimmer rounded" />}>
              <HeroSubtitle sector={decoded} />
            </Suspense>
          </div>
          <Suspense fallback={<HeroStatsSkeleton />}>
            <HeroStats sector={decoded} />
          </Suspense>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="sr-only">All {decoded} stocks</h2>
        <Suspense fallback={<SectionSkeleton h={400} />}>
          <SectorTable sector={decoded} />
        </Suspense>
      </section>

      <PageFooter kind="sector" page="sectors" sector={decoded} />
    </main>
  );
}

async function HeroSubtitle({ sector }: { sector: Sector }) {
  const data = await getSector(sector);
  if (!data) return null;
  return (
    <p className="mt-1 text-sm t-mid">
      {formatCompactINR(data.totalMarketCap)} total market cap · {data.count} listed stocks
    </p>
  );
}

async function HeroStats({ sector }: { sector: Sector }) {
  const data = await getSector(sector);
  if (!data) return null;
  return (
    <dl className="flex gap-8">
      <div><dt className="t-label">Average move</dt><dd className="mt-0.5 text-lg font-semibold"><Delta value={data.avgChangePct} /></dd></div>
      <div><dt className="t-label">Average score</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{data.avgScore != null ? Math.round(data.avgScore) : "—"}</dd></div>
    </dl>
  );
}

function HeroStatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3">
      <SectionSkeleton h={68} w={140} />
      <SectionSkeleton h={68} w={140} />
    </div>
  );
}

async function SectorTable({ sector }: { sector: Sector }) {
  const data = await getSector(sector);
  if (!data) return <Preparing what="stocks" />;
  const rows = [...data.rows].sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0));
  return <StockTable rows={rows} showScore showSignal />;
}

function SectionSkeleton({ h = 256, w }: { h?: number; w?: number }) {
  return <div className="shimmer rounded-2xl" style={{ height: h, width: w }} />;
}
