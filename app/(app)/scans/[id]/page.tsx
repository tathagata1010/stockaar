import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { TrackRecord } from "@/components/scans/TrackRecord";
import { ShareLink } from "@/components/ShareLink";
import { PRICE_RULES } from "@/lib/price-rules";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS, findScan, type Scan, type ScanGroup } from "@/lib/scans";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const scan = findScan((await params).id);
  if (!scan) return { title: "Scan not found", robots: { index: false } };
  return {
    title: `${scan.name}: NSE Stock Scan`,
    description: `${scan.finds} Rule: ${scan.rule}`,
    alternates: { canonical: `/scans/${scan.id}` },
  };
}

const COLUMNS: Record<ScanGroup, Parameters<typeof ScanTable>[0]["columns"]> = {
  Price: ["sp", "st", "p", "d", "r1m", "r3m", "r1y", "hi", "mc"],
  Volume: ["sp", "vol", "p", "d", "r1m", "r3m", "st", "mc"],
  Results: ["qp", "q", "ry", "ey", "p", "r3m", "pe", "mc"],
  Business: ["sp", "p", "pe", "roe", "rc", "deb", "s3", "p3", "mc"],
  Combined: ["sp", "st", "p", "r3m", "pe", "roe", "ey", "hi", "mc"],
  Caution: ["sp", "p", "r3m", "r1y", "pe", "deb", "ey", "mc"],
};

export default async function ScanPage({ params }: Props) {
  const scan = findScan((await params).id);
  if (!scan) notFound();
  const related = SCANS.filter((s) => s.group === scan.group && s.id !== scan.id).slice(0, 5);

  return (
    <main>
      <div className="page-head">
        <Link href="/scans" className="text-sm t-muted hover:text-fg hover:underline">All scans</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="t-hero">{scan.name}</h1>
          <ShareLink title={`${scan.name}: NSE stock scan`} />
        </div>
        <p className="mt-1 text-sm t-mid">{scan.finds}</p>
        <dl className="mt-4 grid max-w-3xl gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="t-label">The rule</dt><dd className="mt-0.5">{scan.rule}</dd></div>
          <div><dt className="t-label">Check next</dt><dd className="mt-0.5">{scan.check}</dd></div>
        </dl>
      </div>
      <Suspense fallback={<div className="h-96 rounded-lg shimmer" />}>
        <Results scan={scan} />
      </Suspense>
      <section className="mt-10">
        <h2 className="t-h3">More {scan.group.toLowerCase()} scans</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {related.map((s) => (
            <li key={s.id}><Link href={`/scans/${s.id}`} className="btn-ghost">{s.name}</Link></li>
          ))}
        </ul>
      </section>
      <PageFooter kind="market" page="scan" />
    </main>
  );
}

async function Results({ scan }: { scan: Scan }) {
  const data = await getScanData();
  if (!data) return <Preparing what="results" />;
  // Only price scans can be replayed, so only they know who was on the list a week ago.
  const before = data.snap.weekAgo?.[scan.id];
  const fresh = before ? data.results.byScan[scan.id].filter((s) => !before.includes(s)) : undefined;
  return (
    <>
      <TrackRecord id={scan.id} record={data.snap.record} priceRule={scan.id in PRICE_RULES} />
      <ScanTable
        rows={data.results.byScan[scan.id].map((s) => data.results.rows[s])}
        columns={(scan.id.startsWith("management-") || scan.id.startsWith("targets-")) ? ["sp", "ol", "p", "r3m", "ry", "ey", "pe", "mc"] : COLUMNS[scan.group].includes(scan.sort) ? COLUMNS[scan.group] : ["sp", scan.sort, ...COLUMNS[scan.group].filter((id) => id !== "sp")]}
        sortBy={scan.sort}
        ascending={["low-price-to-earnings", "oversold", "magic-formula", "profit-without-cash"].includes(scan.id)}
        filename={scan.id}
        fresh={fresh}
      />
      <p className="mt-3 t-caption">Prices up to {asOfLabel(data.snap.asOf)}. Company figures are the latest reported.</p>
    </>
  );
}
