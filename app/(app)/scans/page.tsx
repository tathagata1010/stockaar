import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { PageFooter } from "@/components/PageFooter";
import { AskScan } from "@/components/scans/AskScan";
import { Preparing } from "@/components/scans/Preparing";
import { SavedScans } from "@/components/scans/SavedScans";
import { StockLogo } from "@/components/StockLogo";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS, SCAN_GROUPS } from "@/lib/scans";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Stock Scans: Ready-Made Lists for NSE Stocks",
  description: `${SCANS.length} ready-made scans of NSE stocks: 52-week highs, breakouts, volume surges, fast growers, low-debt companies and warning signs. Every rule is shown.`,
  alternates: { canonical: "/scans" },
};

export default function ScansPage() {
  return (
    <main>
      <div className="page-head flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">Scans</h1>
          <p className="mt-1 text-sm t-mid">Ready-made lists of stocks that share something. Every rule is shown, and price scans show what happened next.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/scans/match" className="btn-ghost">Scan Match</Link>
          <Link href="/screener" className="btn-ghost">All filters</Link>
        </div>
      </div>
      <section className="mb-10 max-w-3xl">
        <h2 className="mb-2 t-h2">Looking for something else?</h2>
        <AskScan />
      </section>
      <SavedScans />
      <Suspense fallback={<ScanList data={null} />}>
        <LoadedList />
      </Suspense>
      <PageFooter kind="market" page="scans" />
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
    <div className="space-y-10">
      {SCAN_GROUPS.map(({ group, intro }) => (
        <section key={group} aria-labelledby={`g-${group}`} className="grid gap-x-8 gap-y-3 lg:grid-cols-[180px_1fr]">
          <div>
            <h2 id={`g-${group}`} className="t-h2">{group}</h2>
            <p className="mt-0.5 text-sm t-muted">{intro}</p>
          </div>
          <ul className="border-t border-border">
            {SCANS.filter((s) => s.group === group).map((s) => {
              const symbols = data?.results.byScan[s.id] ?? [];
              const rows = data?.results.rows ?? {};
              const past = data?.snap.record.scans[s.id];
              const any = data?.snap.record.any;
              const top = [...symbols].sort((a, b) => (rows[b]?.mc ?? 0) - (rows[a]?.mc ?? 0)).slice(0, 4);
              return (
                <li key={s.id} className="border-b border-hairline">
                  <Link href={`/scans/${s.id}`} className="flex items-center gap-4 py-3 hover:bg-bg-2 sm:px-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{s.name}</span>
                      <span className="block text-sm t-muted">{s.finds}</span>
                      {past && any && <span className="mt-0.5 block t-caption">{past.beat}% beat the Nifty over the next month. Any stock: {any.beat}%.</span>}
                    </span>
                    <span className="hidden shrink-0 gap-1 md:flex" aria-hidden>
                      {top.map((sym) => <StockLogo key={sym} symbol={sym} size="xs" />)}
                    </span>
                    <span className="w-10 shrink-0 text-right text-lg font-semibold tabular-nums">{data ? symbols.length : "–"}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 t-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
