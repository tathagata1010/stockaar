import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSector } from "@/lib/sectors";
import { ALL_SECTORS, NSE_SYMBOLS, type Sector } from "@/lib/nse-symbols";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { GroupPicture } from "@/components/scans/GroupPicture";
import { ScanTable } from "@/components/scans/ScanTable";
import { Preparing } from "@/components/scans/Preparing";
import { StockTable } from "@/components/StockTable";
import { PageFooter } from "@/components/PageFooter";
import { Delta } from "@/components/ui/StockCells";
import { formatCompactINR } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export async function generateStaticParams() {
  return ALL_SECTORS.map((s) => ({ sector: s }));
}

export async function generateMetadata({ params }: { params: Promise<{ sector: string }> }) {
  const sector = decodeURIComponent((await params).sector) as Sector, n = NSE_SYMBOLS.filter((s) => s.sector === sector).length;
  if (!ALL_SECTORS.includes(sector)) return { title: "Sector not found", robots: { index: false } };
  return preview({
    title: `${asKind(sector)} Stocks on NSE: All ${n} Compared`,
    description: `Every ${sector} company we follow on NSE, with price, returns, P/E, growth and strength side by side, and how the sector did in the latest session. Free, no login.`,
    alternates: { canonical: `/sectors/${encodeURIComponent(sector)}` },
  });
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
      <section className="page-head">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/sectors" className="text-sm t-muted hover:text-fg hover:underline">All sectors</Link>
            <h1 className="mt-1 t-hero">
              {asKind(decoded)} stocks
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

      <section>
        <h2 className="sr-only">All {asKind(decoded)} stocks</h2>
        <Suspense fallback={<SectionSkeleton h={400} />}>
          <SectorTable sector={decoded} />
        </Suspense>
      </section>

      <PageFooter page="sectors" />
    </main>
  );
}

/** "Bank stocks", not "Banks stocks". */
const asKind = (sector: string) => sector.replace(/^(Bank|Metal|Textile|Chemical)s$/, "$1");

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
  const scans = await getScanData().catch(() => null);
  const symbols = NSE_SYMBOLS.filter((s) => s.sector === sector && s.exchange === "NSE").map((s) => s.symbol), known = symbols.flatMap((s) => scans?.results.rows[s] ?? []);
  if (scans && known.length) {
    return (
      <>
        <GroupPicture name={sector} symbols={symbols} data={scans} upbeatHref={`/screener?sector=${encodeURIComponent(sector)}&outlook=upbeat`} />
        <h2 className="mb-3 mt-10 t-h2">The companies</h2>
        <ScanTable rows={known} columns={["sp", "st", "p", "d", "r3m", "r1y", "ey", "pe", "sc", "mc"]} sortBy="mc" filename={`${sector.toLowerCase()}-stocks`} />
        <p className="mt-3 t-caption">Prices up to {asOfLabel(scans.snap.asOf)}.</p>
      </>
    );
  }
  const data = await getSector(sector);
  if (!data) return <Preparing what="stocks" />;
  const rows = [...data.rows].sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0));
  return <StockTable rows={rows} showScore showSignal />;
}

function SectionSkeleton({ h = 256, w }: { h?: number; w?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h, width: w }} />;
}
