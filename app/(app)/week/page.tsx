import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { ShareLink } from "@/components/ShareLink";
import { Panel } from "@/components/ui/Panel";
import { MoveList } from "@/components/ui/Visuals";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { summariseWeek, weekHeadline, type WeekMove } from "@/lib/week";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "This Week in Indian Stocks: Winners, Losers and Sectors",
  description: "The Indian market's week in a few numbers: how many stocks rose, the biggest moves, sector by sector, and which companies climbed the rankings.",
  alternates: { canonical: "/week" },
};

export default function WeekPage() {
  return (
    <main>
      <div className="page-head flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">This week in numbers</h1>
          <p className="mt-1 text-sm t-mid">The last five sessions, for people who do not watch the market every day.</p>
        </div>
        <ShareLink title="This week in Indian stocks" />
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter page="week" />
    </main>
  );
}

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="summary" />;
  const w = summariseWeek(data.snap, data.results);
  const best = [...w.sectors].sort((a, b) => b.r - a.r)[0];
  const list = (items: WeekMove[]) => items.map((m) => ({ label: m.n, href: `/stock/${encodeURIComponent(m.s)}`, move: m.r, symbol: m.s }));
  return (
    <div className="space-y-4">
      <p className="mb-6 max-w-3xl text-xl leading-relaxed">
        {weekHeadline(w)} {w.above200.now}% are above their long-term average, against {w.above200.before}% a week ago.
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Rose the most"><MoveList items={list(w.up)} /></Panel>
        <Panel title="Fell the most"><MoveList items={list(w.down)} /></Panel>
      </div>
      <Panel title="Sector by sector" lead={`${w.sectors.filter((s) => s.r > 0).length} of ${w.sectors.length} sectors rose${best ? `. ${best.name} did best, ${best.r >= 0 ? "up" : "down"} ${Math.abs(best.r).toFixed(1)}% on average` : ""}`}>
        <MoveList items={w.sectors.map((s) => ({ label: s.name, href: `/sectors/${encodeURIComponent(s.name)}`, move: s.r }))} className="sm:columns-2 sm:gap-12 sm:[&>li]:break-inside-avoid" />
      </Panel>
      <section className="pt-8">
        <h2 className="t-h2">Climbing the rankings</h2>
        <p className="mb-3 mt-0.5 text-sm t-muted">Companies whose strength rating rose the most over the past month.</p>
        <ScanTable rows={w.climbers} columns={["sp", "st", "p", "r1m", "r3m", "ey", "mc"]} sortBy="st" toolbar={false} filename="climbers" />
      </section>
      <p className="t-caption">Five sessions up to {asOfLabel(w.asOf)}. Lists cover companies worth ₹5,000 Cr or more.</p>
    </div>
  );
}
