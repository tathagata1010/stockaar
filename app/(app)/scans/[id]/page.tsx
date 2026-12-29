import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanArt } from "@/components/scans/ScanArt";
import { Panel } from "@/components/ui/Panel";
import { CountBars } from "@/components/ui/Visuals";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { ScanTable } from "@/components/scans/ScanTable";
import { TrackRecord } from "@/components/scans/TrackRecord";
import { ShareLink } from "@/components/ShareLink";
import { RecordTable } from "@/components/market/RecordTable";
import { monthOf } from "@/lib/market-view";
import { PRICE_RULES } from "@/lib/price-rules";
import { DELIVERY_RULES } from "@/lib/volume-view";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS, findScan, type Scan, type ScanGroup } from "@/lib/scans";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const scan = findScan((await params).id);
  if (!scan) return { title: "Scan not found", robots: { index: false } };
  return preview({
    title: `${scan.name}: NSE Stock Scan`,
    description: `${scan.finds} Rule: ${scan.rule}`,
    alternates: { canonical: `/scans/${scan.id}` },
  });
}

const DELIVERY = ["sp", "dk", "dl", "vol", "p", "d", "r1m", "r3m", "mc"] as const;
const COLUMNS: Record<ScanGroup, Parameters<typeof ScanTable>[0]["columns"]> = {
  Price: ["sp", "st", "p", "d", "r1m", "r3m", "r1y", "hi", "mc"],
  Volume: ["sp", "vol", "dl", "dk", "p", "d", "r1m", "r3m", "mc"],
  Candles: ["sp", "p", "d", "r1m", "r3m", "vol", "dl", "hi", "mc"],
  Results: ["qp", "q", "ry", "ey", "p", "r3m", "pe", "mc"],
  Business: ["sp", "p", "pe", "roe", "rc", "deb", "s3", "p3", "mc"],
  Investors: ["sp", "p", "pe", "roe", "rc", "deb", "p3", "ey", "hi", "mc"],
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
      </div>
      <Suspense fallback={<div className="h-96 rounded-lg shimmer" />}>
        <Results scan={scan} />
      </Suspense>
      <section className="mt-10">
        <h2 className="t-h3">{scan.group === "Investors" ? "More investors' rules" : `More ${scan.group.toLowerCase()} scans`}</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {related.map((s) => (
            <li key={s.id}><Link href={`/scans/${s.id}`} className="pill">{s.name}</Link></li>
          ))}
        </ul>
      </section>
      <PageFooter page="scan" />
    </main>
  );
}

async function Results({ scan }: { scan: Scan }) {
  const data = await getScanData();
  if (!data) return <Preparing what="results" />;
  // Only price scans can be replayed, so only they know who was on the list a week ago.
  const before = data.snap.weekAgo?.[scan.id];
  const fresh = before ? data.results.byScan[scan.id].filter((s) => !before.includes(s)) : undefined;
  const symbols = data.results.byScan[scan.id], sectors = new Map<string, number>();
  for (const x of symbols) { const k = SYMBOL_META_BY_SYMBOL[x]?.sector ?? "Other"; sectors.set(k, (sectors.get(k) ?? 0) + 1); }
  const most = [...sectors].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Panel>
          <div className="flex items-start gap-4">
            <ScanArt id={scan.id} group={scan.group} className="shrink-0" />
            <p><span className="block text-3xl font-semibold leading-none tabular-nums">{symbols.length}</span><span className="mt-1 block text-sm t-mid">{symbols.length === 1 ? "stock passes" : "stocks pass"}{fresh?.length ? `, ${fresh.length} new this week` : ""}</span></p>
          </div>
          <dl className="mt-5 space-y-3 text-sm">
            <div><dt className="t-label">The rule</dt><dd className="mt-0.5">{scan.rule}</dd></div>
            {scan.leaves && <div><dt className="t-label">What we cannot check</dt><dd className="mt-0.5">{scan.leaves}</dd></div>}
            <div><dt className="t-label">Check next</dt><dd className="mt-0.5">{scan.check}</dd></div>
          </dl>
        </Panel>
        {symbols.length >= 5 && <Panel title="Where they are" lead={most[0][1] / symbols.length >= 0.3 ? `${Math.round((most[0][1] / symbols.length) * 100)}% come from one sector, ${most[0][0]}` : "Spread over several sectors"}><CountBars rows={most.map(([label, count]) => ({ label, count, href: `/sectors/${encodeURIComponent(label)}` }))} /></Panel>}
      </div>
      {scan.id in DELIVERY_RULES ? (
        data.delivery.any && (
          <section aria-labelledby="record" className="mb-8">
            <h2 id="record" className="t-h2">What happened next</h2>
            <p className="mb-3 mt-1 max-w-3xl text-sm t-mid">Return over the following month, less that of the Nifty 500.</p>
            <RecordTable kind="On the day" share="Beat the market" unit="Cases" any={data.delivery.any} anyLabel="Any stock, any day" rows={[{ id: scan.id, label: "On this list", record: data.delivery.by[scan.id] }]} />
            <p className="mt-2 max-w-3xl t-caption">Every day from {monthOf(data.delivery.from)} to {monthOf(data.delivery.to)}, each stock followed for 21 sessions. One year is a short test. The list of companies is today&apos;s, and costs and dividends are left out.</p>
          </section>
        )
      ) : <TrackRecord id={scan.id} record={data.snap.record} priceRule={scan.id in PRICE_RULES} />}
      <ScanTable
        rows={symbols.map((s) => data.results.rows[s])}
        columns={scan.id in DELIVERY_RULES ? [...DELIVERY] : (scan.id.startsWith("management-") || scan.id.startsWith("targets-")) ? ["sp", "ol", "p", "r3m", "ry", "ey", "pe", "mc"] : scan.id.startsWith("promoters-") ? ["sp", "pb", "p", "r3m", "r1y", "pe", "roe", "deb", "p3", "mc"] : COLUMNS[scan.group].includes(scan.sort) ? COLUMNS[scan.group] : ["sp", scan.sort, ...COLUMNS[scan.group].filter((id) => id !== "sp")]}
        sortBy={scan.sort}
        ascending={["low-price-to-earnings", "oversold", "magic-formula", "profit-without-cash"].includes(scan.id)}
        filename={scan.id}
        fresh={fresh}
      />
      <p className="mt-3 t-caption">Prices up to {asOfLabel(data.snap.asOf)}. Company figures are the latest reported.</p>
    </>
  );
}
