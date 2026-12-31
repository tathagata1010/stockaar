import { Suspense } from "react";
import Link from "next/link";
import { StockLogo } from "@/components/StockLogo";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { StirChart } from "@/components/market/StirChart";
import { getStockDays, oncePer } from "@/lib/market-days";
import { readStir, sameSession, stirOf, withToday } from "@/lib/stir";
import { getRecentBlockDeals } from "@/lib/inst-flows";
import type { Deal } from "@/lib/inst-flows";
import { Preparing } from "@/components/scans/Preparing";
import { StockGrid } from "@/components/StockGrid";
import { slimRow } from "@/lib/slim-row";
import { PageFooter } from "@/components/PageFooter";
import { InPageSearch } from "@/components/InPageSearch";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { LazyMount } from "@/components/LazyMount";
import { formatCompactINR } from "@/lib/utils";
import { ArrowUp, ArrowDown, TrendingUp, TrendingDown, Calendar, Layers } from "lucide-react";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export const metadata = preview({
  title: "Unusual Activity in NSE Stocks: Volume Spikes and Sharp Moves",
  description: "Unusual moves on NSE and BSE today: volume spikes, gap-ups, gap-downs, 52-week highs and lows. Refreshed through the day.",
  alternates: { canonical: "/anomalies" },
  keywords: ["volume spike stocks", "52 week high NSE", "stock anomalies India", "unusual stock activity"],
});

const recentStir = oncePer(stirOf);

type AnomalyKind = "gap-up" | "gap-down" | "new-high" | "new-low" | "earnings-soon";
type AnomalyRow = UniverseRow & { kinds: AnomalyKind[] };

function detect(rows: UniverseRow[]): AnomalyRow[] {
  const out: AnomalyRow[] = [];
  for (const r of rows) {
    const kinds: AnomalyKind[] = [];
    if (r.quote && r.quote.changePct > 3) kinds.push("gap-up");
    if (r.quote && r.quote.changePct < -3) kinds.push("gap-down");
    if (r.rangePosition !== null && r.rangePosition > 95) kinds.push("new-high");
    if (r.rangePosition !== null && r.rangePosition < 5) kinds.push("new-low");
    if (r.fundamentals?.earningsDate) {
      const days = (r.fundamentals.earningsDate - Date.now()) / (1000 * 60 * 60 * 24);
      if (days >= -1 && days <= 7) kinds.push("earnings-soon");
    }
    if (kinds.length > 0) out.push({ ...r, kinds });
  }
  return out;
}

function matchAnomaly(r: AnomalyRow, q: string): boolean {
  if (!q) return true;
  const n = q.toLowerCase();
  return (
    r.entry.symbol.toLowerCase().includes(n) ||
    r.entry.name.toLowerCase().includes(n) ||
    (r.entry.sector?.toLowerCase().includes(n) ?? false)
  );
}

function matchDeal(d: Deal, q: string): boolean {
  if (!q) return true;
  const n = q.toLowerCase();
  return (
    d.symbol.toLowerCase().includes(n) ||
    d.client.toLowerCase().includes(n) ||
    d.category.toLowerCase().includes(n)
  );
}

export default function AnomaliesPage(props: { searchParams: Promise<{ q?: string }> }) {
  return (
    <Suspense fallback={<AnomaliesShell />}>
      <AnomaliesInner searchParamsPromise={props.searchParams} />
    </Suspense>
  );
}

function AnomaliesShell() {
  return (
    <main className="space-y-6">
      <div className="h-64 shimmer rounded-lg" />
      <div className="space-y-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-72 shimmer rounded-lg" />
        ))}
      </div>
    </main>
  );
}

async function AnomaliesInner({ searchParamsPromise }: { searchParamsPromise: Promise<{ q?: string }> }) {
  const [universe, days, blockDeals, sp] = await Promise.all([
    getUniverse(),
    getStockDays().catch(() => null),
    getRecentBlockDeals(50).catch(() => []),
    searchParamsPromise,
  ]);
  const query = (sp.q ?? "").trim();
  const anomalies = detect(universe);
  if (!universe.length) return <Preparing what="activity" />;

  // Counted by the rule of the lists below, so the two always agree.
  const sharp = (up: boolean) => universe.filter((r) => r.quote && (up ? r.quote.changePct > 3 : r.quote.changePct < -3)).length;
  const stir = days && days.days.length > 21 ? readStir(withToday(recentStir(days), { up: sharp(true), down: sharp(false) }, sameSession(days, universe.flatMap((r) => (r.quote ? [{ s: r.entry.symbol, last: r.quote.lastPrice, before: r.quote.lastPrice - r.quote.change }] : []))))) : null;

  const filteredAnomalies = anomalies.filter((r) => matchAnomaly(r, query));
  const filteredDeals = blockDeals.filter((d) => matchDeal(d, query));

  const gapUps = filteredAnomalies.filter((r) => r.kinds.includes("gap-up"));
  const gapDowns = filteredAnomalies.filter((r) => r.kinds.includes("gap-down"));
  const newHighs = filteredAnomalies.filter((r) => r.kinds.includes("new-high"));
  const newLows = filteredAnomalies.filter((r) => r.kinds.includes("new-low"));
  const earnings = filteredAnomalies.filter((r) => r.kinds.includes("earnings-soon"));

  const sections: TS[] = [
    { id: "gap-up", label: "Sharp rises", icon: <ArrowUp className="h-3.5 w-3.5" />, badge: gapUps.length },
    { id: "gap-down", label: "Sharp falls", icon: <ArrowDown className="h-3.5 w-3.5" />, badge: gapDowns.length },
    { id: "new-high", label: "One-year highs", icon: <TrendingUp className="h-3.5 w-3.5" />, badge: newHighs.length },
    { id: "new-low", label: "One-year lows", icon: <TrendingDown className="h-3.5 w-3.5" />, badge: newLows.length },
    { id: "earnings", label: "Results soon", icon: <Calendar className="h-3.5 w-3.5" />, badge: earnings.length },
    { id: "block-deals", label: "Block deals", icon: <Layers className="h-3.5 w-3.5" />, badge: filteredDeals.length },
  ];

  const hero = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="t-hero">Unusual activity</h1>
        <p className="mt-1 text-sm t-mid">Sharp moves, one-year highs and lows, results due soon and large block deals.</p>
      </div>
      <div className="w-full sm:w-72"><InPageSearch placeholder="Filter by name, sector or client" /></div>
      {!query && stir && <section className="card w-full p-4 sm:p-5"><h2 className="mb-4 max-w-2xl font-medium leading-snug">{stir.says}</h2><StirChart stir={stir} /></section>}
    </div>
  );

  return (
    <main>
      <StickyScrollLayout hero={hero} sections={sections}>
        <Section id="gap-up" title="Up more than 3%" rows={gapUps} empty={query ? `Nothing up over 3% matches “${query}”.` : "Nothing is up more than 3% today."} />
        <Section id="gap-down" title="Down more than 3%" rows={gapDowns} empty={query ? `Nothing down over 3% matches “${query}”.` : "Nothing is down more than 3% today."} />
        <Section id="new-high" title="At or near a one-year high" rows={newHighs} empty={query ? `No one-year highs match “${query}”.` : "No new 52-week highs today."} />
        <Section id="new-low" title="At or near a one-year low" rows={newLows} empty={query ? `No one-year lows match “${query}”.` : "No new 52-week lows today."} />
        <Section id="earnings" title="Results within 7 days" rows={earnings} empty={query ? `No upcoming earnings matching “${query}”.` : "No earnings announcements in the next 7 days."} />
        <BlockDealsSection deals={filteredDeals} query={query} />
      </StickyScrollLayout>
      <PageFooter page="anomalies" />
    </main>
  );
}

function Section({ id, title, rows, empty }: { id: string; title: string; rows: AnomalyRow[]; empty: string }) {
  return (
    <StickySection id={id}>
      <h2 className="mb-3 t-h2">{title} <span className="ml-1 text-sm font-normal t-muted">{rows.length}</span></h2>
      <LazyMount minHeight={300}>
        <StockGrid rows={rows.map(slimRow)} emptyText={empty} />
      </LazyMount>
    </StickySection>
  );
}

function BlockDealsSection({ deals, query }: { deals: Deal[]; query: string }) {
  return (
    <StickySection id="block-deals">
      <h2 className="t-h2">Block deals <span className="ml-1 text-sm font-normal t-muted">{deals.length}</span></h2>
      <p className="mb-3 mt-0.5 text-sm t-muted">Large trades agreed between two parties, as reported by NSE</p>
      {deals.length === 0 ? (
        <p className="text-sm t-muted">{query ? `No block deals match “${query}”.` : "NSE reported no block deals for the latest session."}</p>
      ) : (
        <div className="overflow-x-auto card">
          <table className="data-table">
            <thead><tr><th>Stock</th><th className="!text-left">Who</th><th className="!text-left">Did what</th><th>Worth</th><th>Shares</th><th>Price</th><th>Date</th></tr></thead>
            <tbody>
              {deals.map((d, i) => (
                <tr key={`${d.date}-${d.symbol}-${d.client}-${d.side}-${i}`}>
                  <td><Link prefetch={false} href={`/stock/${encodeURIComponent(d.symbol)}`} className="flex items-center gap-2.5 font-medium hover:underline"><StockLogo symbol={d.symbol} size="xs" />{d.symbol}</Link></td>
                  <td className="max-w-[300px] truncate !text-left" title={d.client}>{d.client}{d.category !== "OTHER" && <span className="chip ml-2">{d.category === "FII" ? "Foreign" : "Indian fund"}</span>}</td>
                  <td className={`!text-left font-medium ${d.side === "BUY" ? "text-accent" : "text-danger"}`}>{d.side === "BUY" ? "Bought" : "Sold"}</td>
                  <td className="font-medium">{formatCompactINR(d.value)}</td>
                  <td>{d.qty.toLocaleString("en-IN")}</td>
                  <td>{d.price.toFixed(2)}</td>
                  <td className="t-muted">{d.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </StickySection>
  );
}

