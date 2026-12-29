import { Tabbed } from "@/components/ui/Tabbed";
import Link from "next/link";
import { Suspense } from "react";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { MarketTabs } from "@/components/market/MarketTabs";
import { YearSwarm } from "@/components/market/YearSwarm";
import { Panel } from "@/components/ui/Panel";
import { StatTile } from "@/components/ui/Visuals";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { STAGES } from "@/lib/screen";
import type { Stage } from "@/lib/technical-universe";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Market Health: How Many NSE Stocks Are Really Rising",
  description: "See whether the Nifty's move is shared: stocks above their 50 and 200-day averages, new highs and lows, and sharp moves over the past year. Free, no login.",
  alternates: { canonical: "/market" },
});

export default function MarketPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Market health</h1>
        <p className="mt-1 text-sm t-mid">An index can rise on a few big companies while most stocks fall. These charts show what the rest are doing.</p>
      </div>
      <MarketTabs active="market" />
      <Suspense fallback={<div className="h-[720px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter page="market" />
    </main>
  );
}

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="charts" />;
  const { snap } = data;
  const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
  const points = snap.history.map((h) => ({
    t: h.t, nifty: Math.round(h.nifty), above50: share(h.above50, h.n), above200: share(h.above200, h.n), highs: h.highs, lows: h.lows, up4: h.up4, down4: h.down4,
  }));
  const now = points[points.length - 1];
  const monthAgo = points[Math.max(0, points.length - 5)];
  const counts = new Map<Stage, number>();
  const staged = Object.values(snap.rows).filter((r) => r.stage);
  for (const r of staged) counts.set(r.stage!, (counts.get(r.stage!) ?? 0) + 1);
  const move = now.above200 - monthAgo.above200;
  // What each chart shows, in one sentence worked out from its own figures.
  const against = (n: number, before: number) => (Math.abs(n - before) < 3 ? "about the same as a month ago" : `${n > before ? "up" : "down"} from ${before}% a month ago`);
  const more = (up: number, down: number, a: string, b: string) => (up === down ? `As many ${a} as ${b}: ${up} each` : up > down ? `More ${a} than ${b}: ${up} against ${down}` : `More ${b} than ${a}: ${down} against ${up}`);
  const niftyMove = (now.nifty / points[0].nifty - 1) * 100;
  const niftySays = `The index is ${niftyMove >= 0 ? "up" : "down"} ${Math.abs(niftyMove).toFixed(1)}% over the same time`;

  return (
    <>
      <p className="max-w-3xl text-lg leading-relaxed">
        {now.above200}% of stocks are above their 200-day average, {Math.abs(move) < 3 ? "about the same as a month ago" : `${move > 0 ? "up" : "down"} from ${monthAgo.above200}% a month ago`}.{" "}
        {now.above200 >= 60 ? "The long-term trend is up for most of the market." : now.above200 >= 40 ? "The market is split, so the company matters more than the index." : "The long-term trend is down for most of the market."}
      </p>

      <Panel title="Where stocks are in their trend" lead="Open one to see the stocks in it" className="mt-6">
        <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full">
          {STAGES.map((s, i) => <div key={s.value} className={["bg-accent", "bg-accent/40", "bg-danger/40", "bg-danger"][i]} style={{ flexGrow: counts.get(s.value) ?? 0 }} />)}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {STAGES.map((s) => <li key={s.value}><StatTile href={`/screener?stage=${s.value}`} value={counts.get(s.value) ?? 0} label={s.label} note={s.means} className="h-full" /></li>)}
        </ul>
      </Panel>

      <Panel id="year" title="The past year, company by company" lead="All set out together. Each moves right as its price rises and left as it falls" className="mt-4">
        <YearSwarm />
      </Panel>

      <div className="mt-8">
        <Tabbed label="Chart" items={[
          { id: "long", label: "Long-term average", content: (
            <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Stocks above their long-term average" lead={`${now.above200}% are above it now, ${against(now.above200, monthAgo.above200)}. The dashed line is half`}>
              <HistoryChart points={points} unit="%" middle={50} filled series={[{ key: "above200", label: "Above 200-day average", tone: "brand" }]} />
            </Panel>
            <Panel title="Nifty 50" lead={niftySays}>
              <HistoryChart points={points} series={[{ key: "nifty", label: "Nifty 50", tone: "brand" }]} />
            </Panel>
            </div>
          ) },
          { id: "short", label: "50-day average", content: (
            <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Stocks above their 50-day average" lead={`${now.above50}% are above it now, ${against(now.above50, monthAgo.above50)}. It turns sooner than the long-term one, with more false alarms`}>
              <HistoryChart points={points} unit="%" middle={50} filled series={[{ key: "above50", label: "Above 50-day average", tone: "brand" }]} />
            </Panel>
            <Panel title="Nifty 50" lead={niftySays}>
              <HistoryChart points={points} series={[{ key: "nifty", label: "Nifty 50", tone: "brand" }]} />
            </Panel>
            </div>
          ) },
          { id: "highs", label: "New highs and lows", content: (
            <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="New one-year highs and lows" lead={`${more(now.highs, now.lows, "new highs", "new lows")}. Counted every fifth session`}>
              <HistoryChart points={points} series={[{ key: "highs", label: "New highs", tone: "accent" }, { key: "lows", label: "New lows", tone: "danger" }]} />
            </Panel>
            <Panel title="Nifty 50" lead={niftySays}>
              <HistoryChart points={points} series={[{ key: "nifty", label: "Nifty 50", tone: "brand" }]} />
            </Panel>
            </div>
          ) },
          { id: "sharp", label: "Sharp one-day moves", content: (
            <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Sharp one-day moves" lead={`${more(now.up4, now.down4, "sharp rises", "sharp falls")}. A sharp move is 4% or more in a day, counted every fifth session`}>
              <HistoryChart points={points} series={[{ key: "up4", label: "Up 4% or more", tone: "accent" }, { key: "down4", label: "Down 4% or more", tone: "danger" }]} />
            </Panel>
            <Panel title="Nifty 50" lead={niftySays}>
              <HistoryChart points={points} series={[{ key: "nifty", label: "Nifty 50", tone: "brand" }]} />
            </Panel>
            </div>
          ) },
        ]} />
      </div>
      <p className="mt-4 t-caption">Based on {staged.length} NSE stocks, using prices up to {asOfLabel(snap.asOf)}. Today&apos;s list of companies is used for the whole year.</p>
    </>
  );
}
