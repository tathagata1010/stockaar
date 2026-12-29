import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { AskScan } from "@/components/scans/AskScan";
import { Preparing } from "@/components/scans/Preparing";
import { MoreItems } from "@/components/ui/More";
import { Tabbed } from "@/components/ui/Tabbed";
import { ScanCard } from "@/components/scans/ScanCard";
import { SavedScans } from "@/components/scans/SavedScans";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS, SCAN_GROUPS } from "@/lib/scans";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Stock Scans: Ready-Made Lists for NSE Stocks",
  description: `${SCANS.length} ready-made scans of NSE stocks: 52-week highs, breakouts, volume surges, fast growers, low-debt companies and warning signs. Every rule is shown.`,
  alternates: { canonical: "/scans" },
});

export default function ScansPage() {
  return (
    <main>
      <div className="page-head relative sm:flex sm:items-end sm:justify-between sm:gap-4">
        <div>
          <h1 className="t-hero">Scans</h1>
          <p className="mt-1 text-sm t-mid">Lists of stocks that share something. Every rule is shown<span className="max-sm:hidden">, and price scans show what happened next</span>.</p>
        </div>
        <div className="flex shrink-0 gap-2 max-sm:absolute max-sm:right-0 max-sm:top-0.5">
          <Link href="/scans/match" className="btn-ghost">Scan Match</Link>
          <Link href="/screener" className="btn-ghost">All filters</Link>
        </div>
      </div>
      <section className="mb-6 max-w-3xl">
        <h2 className="sr-only">Describe what you want</h2>
        <AskScan />
      </section>
      <SavedScans />
      <Suspense fallback={<ScanList data={null} />}>
        <LoadedList />
      </Suspense>
      <PageFooter page="scans" />
    </main>
  );
}

async function LoadedList() {
  const data = await getScanData();
  return (
    <>
      {!data && <div className="mb-6"><Preparing /></div>}
      <ScanList data={data} />
      {data && <p className="mt-6 t-caption">Prices up to {asOfLabel(data.snap.asOf)}.</p>}
    </>
  );
}

function ScanList({ data }: { data: Awaited<ReturnType<typeof getScanData>> }) {
  return (
    <Tabbed onward label="Kinds of scan" items={SCAN_GROUPS.map(({ group, intro }) => {
      const scans = SCANS.filter((s) => s.group === group);
      return { id: `g-${group}`, label: group, count: scans.length, content: (
        <>
          <p className="mb-4 text-sm t-muted">{intro}</p>
          <MoreItems first={8} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{scans.map((s) => <li key={s.id}><ScanCard scan={s} data={data} /></li>)}</MoreItems>
        </>
      ) };
    })} />
  );
}
