import { Suspense } from "react";
import { MarketMap, type MapStock } from "@/components/charts/MarketMap";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Indian Stock Market Map: NSE Heatmap by Sector",
  description: "Every large NSE stock on one map, sized by market value and coloured by its move today, over a month, a year, or by strength. Free, no login.",
  alternates: { canonical: "/map" },
});

const SHOWN = 400;

export default function MapPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Market map</h1>
        <p className="mt-1 text-sm t-mid">Each box is a company. Bigger boxes are worth more, and deeper colours moved more.</p>
      </div>
      <MarketTabs active="map" />
      <Suspense fallback={<div className="h-[720px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter page="map" />
    </main>
  );
}

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="map" />;
  const stocks = Object.values(data.results.rows)
    .filter((r): r is typeof r & { mc: number } => r.mc !== null)
    .sort((a, b) => b.mc - a.mc)
    .slice(0, SHOWN)
    .map(({ s, n, sec, mc, p, d, r1m, r3m, r1y, st }): MapStock => ({ s, n, sec, mc, p, d: d !== null && Math.abs(d) > 25 ? null : d, r1m, r3m, r1y, st }));
  return (
    <>
      <MarketMap stocks={stocks} />
      <p className="mt-3 t-caption">The {stocks.length} largest companies covered here, using prices up to {asOfLabel(data.snap.asOf)}.</p>
    </>
  );
}
