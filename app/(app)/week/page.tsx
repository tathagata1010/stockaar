import Link from "next/link";
import { Suspense } from "react";
import { ColumnSwarm } from "@/components/anim/ColumnSwarm";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { ShareLink } from "@/components/ShareLink";
import { Panel } from "@/components/ui/Panel";
import { Tabbed } from "@/components/ui/Tabbed";
import { MoveList } from "@/components/ui/Visuals";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { summariseWeek, weekHeadline, type WeekMove } from "@/lib/week";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "This Week in Indian Stocks: Winners, Losers and Sectors",
  description: "The Indian market's week in a few numbers: how many stocks rose, the biggest moves, sector by sector, and which companies climbed the rankings.",
  alternates: { canonical: "/week" },
});

const BANDS: { label: string; to: number; ink: "up" | "down"; a?: number }[] = [
  { label: "Down 10% or more", to: -10, ink: "down" }, { label: "Down 5 to 10%", to: -5, ink: "down", a: 0.75 }, { label: "Down up to 5%", to: 0, ink: "down", a: 0.5 },
  { label: "Up to 5%", to: 5, ink: "up", a: 0.5 }, { label: "Up 5 to 10%", to: 10, ink: "up", a: 0.75 }, { label: "Up 10% or more", to: Infinity, ink: "up" },
];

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
      <Panel title="Where every company ended the week" lead="By how far its price moved in five sessions">
        <ColumnSwarm hash="#price" columns={BANDS.map(({ label, ink, a }) => ({ label, ink, a }))} rows={w.all.map((m) => ({ s: m.s, n: m.n, k: BANDS.findIndex((b) => m.r <= b.to), v: `${m.r > 0 ? "+" : m.r < 0 ? "−" : ""}${Math.abs(m.r).toFixed(1)}%`, tone: m.r > 0 ? "up" : "down" }))} />
      </Panel>
      <div className="pt-4">
        <Tabbed label="Who moved" items={[
          { id: "companies", label: "Companies", content: (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Panel title="Rose the most"><MoveList items={list(w.up)} /></Panel>
              <Panel title="Fell the most"><MoveList items={list(w.down)} /></Panel>
            </div>
          ) },
          { id: "sectors", label: "Sectors", content: (
            <Panel title="Sector by sector" lead={`${w.sectors.filter((s) => s.r > 0).length} of ${w.sectors.length} sectors rose${best ? `. ${best.name} did best, ${best.r >= 0 ? "up" : "down"} ${Math.abs(best.r).toFixed(1)}% on average` : ""}`}>
              <MoveList items={w.sectors.map((s) => ({ label: s.name, href: `/sectors/${encodeURIComponent(s.name)}`, move: s.r }))} className="sm:columns-2 sm:gap-12 sm:[&>li]:break-inside-avoid" />
            </Panel>
          ) },
          { id: "climbers", label: "Climbing the rankings", content: (
            <>
              <p className="mb-3 text-sm t-mid">Companies whose strength rating rose the most over the past month.</p>
              <ScanTable rows={w.climbers} columns={["st", "sp", "p", "r1m", "r3m", "ey", "mc"]} sortBy="st" toolbar={false} filename="climbers" />
            </>
          ) },
        ]} />
      </div>
      <p className="t-caption">Five sessions up to {asOfLabel(w.asOf)}. Lists cover companies worth ₹5,000 Cr or more.</p>
    </div>
  );
}
