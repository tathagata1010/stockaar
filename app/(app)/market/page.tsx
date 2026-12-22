import Link from "next/link";
import { Suspense } from "react";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { STAGES } from "@/lib/screen";
import type { Stage } from "@/lib/technical-universe";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Market Health: How Many NSE Stocks Are Really Rising",
  description: "See whether the Nifty's move is shared: stocks above their 50 and 200-day averages, new highs and lows, and sharp moves over the past year. Free, no login.",
  alternates: { canonical: "/market" },
};

export default function MarketPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Market health</h1>
        <p className="mt-1 text-sm t-mid">An index can rise on a few big companies while most stocks fall. These charts show what the rest are doing.</p>
      </div>
      <Suspense fallback={<div className="h-[720px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter kind="market" page="market" />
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

  return (
    <>
      <p className="max-w-3xl text-lg leading-relaxed">
        {now.above200}% of stocks are above their 200-day average, {Math.abs(move) < 3 ? "about the same as a month ago" : `${move > 0 ? "up" : "down"} from ${monthAgo.above200}% a month ago`}.{" "}
        {now.above200 >= 60 ? "The long-term trend is up for most of the market." : now.above200 >= 40 ? "The market is split, so the company matters more than the index." : "The long-term trend is down for most of the market."}
      </p>

      <section aria-labelledby="stages" className="mt-8">
        <h2 id="stages" className="t-h2">Where stocks are in their trend</h2>
        <div aria-hidden className="mt-3 flex h-4 overflow-hidden rounded">
          {STAGES.map((s, i) => <div key={s.value} className={["bg-accent", "bg-accent/40", "bg-danger/40", "bg-danger"][i]} style={{ width: `${((counts.get(s.value) ?? 0) / staged.length) * 100}%` }} />)}
        </div>
        <ul className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map((s) => (
            <li key={s.value}>
              <Link href={`/screener?stage=${s.value}`} className="group block">
                <span className="block text-2xl font-semibold tabular-nums">{counts.get(s.value) ?? 0}</span>
                <span className="block text-sm font-medium group-hover:underline">{s.label}</span>
                <span className="block text-sm t-muted">{s.means}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-12 grid grid-cols-1 gap-x-12 gap-y-12 lg:grid-cols-2">
        <Panel title="Nifty 50" note="For comparison with the charts beside and below.">
          <HistoryChart points={points} series={[{ key: "nifty", label: "Nifty 50", tone: "brand" }]} />
        </Panel>
        <Panel title="Stocks above their long-term average" note="Share above the 200-day average. The dashed line is half.">
          <HistoryChart points={points} unit="%" middle={50} filled series={[{ key: "above200", label: "Above 200-day average", tone: "brand" }]} />
        </Panel>
        <Panel title="Stocks above their 50-day average" note="Turns sooner than the long-term version, and gives more false alarms.">
          <HistoryChart points={points} unit="%" middle={50} filled series={[{ key: "above50", label: "Above 50-day average", tone: "brand" }]} />
        </Panel>
        <Panel title="New one-year highs and lows" note="Number of stocks, every fifth session.">
          <HistoryChart points={points} series={[{ key: "highs", label: "New highs", tone: "accent" }, { key: "lows", label: "New lows", tone: "danger" }]} />
        </Panel>
        <Panel title="Sharp one-day moves" note="Stocks that moved 4% or more on the sampled day.">
          <HistoryChart points={points} series={[{ key: "up4", label: "Up 4% or more", tone: "accent" }, { key: "down4", label: "Down 4% or more", tone: "danger" }]} />
        </Panel>
      </div>
      <p className="mt-8 t-caption">Based on {staged.length} NSE stocks, using prices up to {asOfLabel(snap.asOf)}. Today&apos;s list of companies is used for the whole year.</p>
    </>
  );
}

function Panel({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="t-h3">{title}</h2>
      <p className="mb-2 text-sm t-muted">{note}</p>
      {children}
    </section>
  );
}
