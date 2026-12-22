import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { ShareLink } from "@/components/ShareLink";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { cn } from "@/lib/utils";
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
      <PageFooter kind="market" page="week" />
    </main>
  );
}

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="summary" />;
  const w = summariseWeek(data.snap, data.results);
  const widest = Math.max(1, ...w.sectors.map((s) => Math.abs(s.r)));
  return (
    <div className="space-y-12">
      <p className="max-w-3xl text-xl leading-relaxed">
        {weekHeadline(w)} {w.above200.now}% are above their long-term average, against {w.above200.before}% a week ago.
      </p>
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        <Moves title="Rose the most" items={w.up} />
        <Moves title="Fell the most" items={w.down} />
      </div>
      <section>
        <h2 className="t-h2">Sector by sector</h2>
        <ul className="mt-3 grid gap-x-12 sm:grid-cols-2">
          {w.sectors.map((s) => {
            const size = (Math.abs(s.r) / widest) * 50;
            return (
              <li key={s.name} className="border-b border-hairline">
                <Link href={`/sectors/${encodeURIComponent(s.name)}`} className="grid grid-cols-[110px_1fr_64px] items-center gap-3 py-2 text-sm hover:bg-bg-2">
                  <span className="truncate">{s.name}</span>
                  <span aria-hidden className="relative h-2.5">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
                    <span className={cn("absolute inset-y-0", s.r >= 0 ? "bg-accent" : "bg-danger")} style={s.r >= 0 ? { left: "50%", width: `${size}%` } : { right: "50%", width: `${size}%` }} />
                  </span>
                  <Delta value={s.r} className="text-right" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h2 className="t-h2">Climbing the rankings</h2>
        <p className="mb-3 mt-0.5 text-sm t-muted">Companies whose strength rating rose the most over the past month.</p>
        <ScanTable rows={w.climbers} columns={["sp", "st", "p", "r1m", "r3m", "ey", "mc"]} sortBy="st" toolbar={false} filename="climbers" />
      </section>
      <p className="t-caption">Five sessions up to {asOfLabel(w.asOf)}. Lists cover companies worth ₹5,000 Cr or more.</p>
    </div>
  );
}

function Moves({ title, items }: { title: string; items: WeekMove[] }) {
  return (
    <section>
      <h2 className="mb-3 t-h2">{title}</h2>
      <ul className="border-t border-border">
        {items.map((m) => (
          <li key={m.s} className="border-b border-hairline">
            <Link prefetch={false} href={`/stock/${m.s}`} className="flex items-center gap-3 py-2.5 text-sm hover:bg-bg-2">
              <StockLogo symbol={m.s} size="xs" />
              <span className="min-w-0 flex-1 truncate font-medium">{m.n}</span>
              <Delta value={m.r} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
