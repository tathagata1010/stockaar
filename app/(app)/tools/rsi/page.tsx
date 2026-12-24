import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { Tabbed } from "@/components/ui/Tabbed";
import { Panel } from "@/components/ui/Panel";
import { SplitBar } from "@/components/ui/Visuals";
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
      <PageFooter page="rsi" />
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
    <div className="space-y-6">
      <Panel title={`Where ${rows.length} stocks stand`} lead={`${low.length} have been sold unusually hard (below 30) and ${high.length} bought unusually hard (above 70)`}>
        <SplitBar parts={[{ label: "below 30", count: low.length, tone: "bg-d1" }, { label: "in between", count: rows.length - low.length - high.length, tone: "bg-border-strong" }, { label: "above 70", count: high.length, tone: "bg-d2" }]} />
      </Panel>
      <Tabbed label="Which list" items={[
        { id: "low", label: "Below 30, sold heavily", count: low.length, content: <ScanTable rows={low} columns={COLUMNS} sortBy="rsi" ascending filename="rsi-below-30" /> },
        { id: "high", label: "Above 70, bought heavily", count: high.length, content: <ScanTable rows={high} columns={COLUMNS} sortBy="rsi" filename="rsi-above-70" /> },
      ]} />
      <p className="t-caption">14-day RSI, using prices up to {asOfLabel(data.snap.asOf)}.</p>
    </div>
  );
}
