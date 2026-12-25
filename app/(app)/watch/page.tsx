import { Suspense } from "react";
import { preload } from "react-dom";
import { Feed } from "@/components/film/Feed";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ShareLink } from "@/components/ShareLink";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { twelveOf } from "@/lib/twelve";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Company Stories: Twelve Indian Stocks a Day, Thirty Seconds Each",
  description: "Watch a hundred dots become a company's year, its profit, its sales and its owners. Twelve NSE companies picked by the day, each in thirty seconds. Free, no login.",
  alternates: { canonical: "/watch" },
};

export default async function WatchPage(props: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await props.searchParams;
  return (
    <main>
      <div className="page-head !mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">Company stories</h1>
          <p className="mt-1 text-sm t-mid">A hundred dots tell each one in thirty seconds.<span className="max-sm:hidden"> Every dot stands for something real: a rupee, a share, a few days of its price.</span></p>
        </div>
        <span className="max-sm:hidden"><ShareLink title="Twelve companies from today, thirty seconds each" /></span>
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer lg:max-w-[500px]" />}><Today asked={typeof s === "string" ? s.toUpperCase() : undefined} /></Suspense>
      <PageFooter page="watch" />
    </main>
  );
}

async function Today({ asked }: { asked?: string }) {
  const data = await getScanData();
  if (!data) return <Preparing what="stories" />;
  const twelve = twelveOf(data), meta = asked ? SYMBOL_META_BY_SYMBOL[asked] : undefined, i = twelve.findIndex((b) => b.symbol === asked);
  // Whoever a shared link names comes first, whether or not the day picked it.
  const list = meta ? [i >= 0 ? twelve[i] : { symbol: meta.symbol, name: meta.name, why: meta.sector }, ...twelve.filter((b) => b.symbol !== asked)] : twelve;
  // The first story is asked for with the page, not after its scripts have run.
  if (list[0]) preload(`/api/story/${encodeURIComponent(list[0].symbol)}`, { as: "fetch", crossOrigin: "anonymous" });
  return (
    <>
      <Feed list={list} asked={!!meta} />
      <p className="mt-4 text-xs t-muted">Prices up to {asOfLabel(data.snap.asOf)}. Companies worth ₹10,000 crore or more, picked by fixed rules from the day&rsquo;s moves and lists. Being here is not a recommendation.</p>
    </>
  );
}
