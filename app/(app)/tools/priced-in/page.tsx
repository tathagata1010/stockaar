import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { PricedInPicker } from "@/components/stock/PricedInPicker";
import { PricedIn } from "@/components/stock/PricedIn";
import { Preparing } from "@/components/scans/Preparing";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { getUniverse } from "@/lib/universe";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Reverse DCF Calculator: What Growth Is the Price Betting On?",
  description: "Pick any NSE stock and see how fast its profit must grow for today's price to pay off, beside how fast it has really grown. Free, no login.",
  alternates: { canonical: "/tools/priced-in" },
});

export default async function PricedInPage({ searchParams }: { searchParams: Promise<{ symbol?: string }> }) {
  const asked = (await searchParams).symbol?.toUpperCase();
  const entry = NSE_SYMBOLS.find((s) => s.symbol === asked) ?? NSE_SYMBOLS.find((s) => s.symbol === "ITC")!;
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">What is the price betting on?</h1>
        <p className="mt-1 text-sm t-mid">Every share price is a bet on future profit.<span className="max-sm:hidden"> This works out how big that bet is, so you can judge whether it sounds possible. Analysts call it a reverse DCF.</span></p>
      </div>
      <div className="max-w-md"><PricedInPicker current={entry.symbol} /></div>
      <section className="card mt-4 p-4 sm:p-6">
        <h2 className="mb-4 t-h2"><Link href={`/stock/${entry.symbol}`} className="underline-offset-4 hover:underline">{entry.name}</Link></h2>
        <Suspense key={entry.symbol} fallback={<div className="h-64 rounded-lg shimmer" />}><Answer symbol={entry.symbol} name={entry.name} /></Suspense>
      </section>
      <section className="card mt-4 p-4 sm:p-6">
        <h2 className="t-h3">Find companies where little is expected</h2>
        <p className="mt-1 text-sm t-mid">A low bar is easier to clear, but sometimes the bar is low for a good reason.</p>
        <Link href="/screener?impliedMax=8&profit3Min=12&roceMin=15" className="btn-ghost mt-4">See companies growing faster than their price assumes</Link>
      </section>
      <PageFooter page="priced-in" />
    </main>
  );
}

async function Answer({ symbol, name }: { symbol: string; name: string }) {
  const universe = await getUniverse();
  if (!universe.length) return <Preparing what="figures" />;
  const row = universe.find((r) => r.entry.symbol === symbol);
  const f = row?.fundamentals;
  return <PricedIn name={name} price={row?.quote?.lastPrice ?? null} pe={f?.trailingPE ?? null} past3={row?.metrics?.profit3 ?? null} lastQuarter={typeof f?.earningsGrowth === "number" ? f.earningsGrowth * 100 : null} />;
}
