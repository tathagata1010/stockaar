import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { asOfLabel, getScanData } from "@/lib/scan-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "RSI Scanner: Overbought and Oversold NSE Stocks",
  description: "Scan NSE stocks by 14-day RSI to find overbought and oversold readings.",
  alternates: { canonical: "/tools/rsi" },
};

const COLUMNS: Parameters<typeof ScanTable>[0]["columns"] = ["rsi", "p", "d", "r1m", "r3m", "vol", "mc"];

export default function RsiPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">RSI scanner</h1>
        <p className="mt-1 text-sm t-mid">
          RSI measures how one-sided recent price moves have been, from 0 to 100. Below 30 means heavy selling and above 70 means heavy buying. Either can last for weeks.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 rounded-lg shimmer" />}>
        <Results />
      </Suspense>
      <PageFooter kind="market" page="rsi" />
    </main>
  );
}

async function Results() {
  const data = await getScanData();
  if (!data) return <Preparing what="RSI readings" />;
  const rows = Object.values(data.results.rows).filter((r) => r.rsi !== null);
  const low = rows.filter((r) => r.rsi! < 30);
  const high = rows.filter((r) => r.rsi! > 70);
  return (
    <div className="space-y-12">
      <p className="text-sm t-mid">
        Of {rows.length} stocks, {low.length} are below 30, {high.length} are above 70, and {rows.length - low.length - high.length} are in between.
      </p>
      <section>
        <h2 className="mb-3 t-h2">Oversold: RSI below 30</h2>
        <ScanTable rows={low} columns={COLUMNS} sortBy="rsi" ascending filename="rsi-below-30" />
      </section>
      <section>
        <h2 className="mb-3 t-h2">Overbought: RSI above 70</h2>
        <ScanTable rows={high} columns={COLUMNS} sortBy="rsi" filename="rsi-above-70" />
      </section>
      <p className="t-caption">14-day RSI, using prices up to {asOfLabel(data.snap.asOf)}.</p>
    </div>
  );
}
