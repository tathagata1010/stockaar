import { Suspense } from "react";
import Link from "next/link";
import { Flame, MessageSquare, ArrowUp, ExternalLink, TrendingUp, Clock, Newspaper } from "lucide-react";
import { getRedditBuzz, type BuzzItem } from "@/lib/reddit-buzz";
import { smartReaderHref } from "@/lib/news/href";
import { StockLogo } from "@/components/StockLogo";
import { Skeleton } from "@/components/Skeleton";
import { AppShell } from "@/components/shell/AppShell";
import { InPageSearch } from "@/components/InPageSearch";
import { EmptySearchResult } from "@/components/empty/EmptySearchResult";
import { LiveDot } from "@/components/anim/LiveDot";
import { PageFooter } from "@/components/PageFooter";

export const dynamic = "force-dynamic";
export const revalidate = 60;

export const metadata = {
  title: "Trending Indian Stocks: Most Talked About on Reddit and in the News",
  description: "Most searched and discussed Indian stocks right now, ranked by retail interest and momentum.",
  alternates: { canonical: "/trending" },
};

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

export default function TrendingPage(props: { searchParams: Promise<{ q?: string }> }) {
  return (
    <AppShell>
      <div className="space-y-6">
        <Hero />
        <Suspense fallback={<BuzzGridSkeleton />}>
          <BuzzGrid searchParamsPromise={props.searchParams} />
        </Suspense>
        <PageFooter kind="trending" page="trending" />
      </div>
    </AppShell>
  );
}

function Hero() {
  return (
    <div className="page-head">
      <h1 className="t-hero">Talked about</h1>
      <p className="mt-1 text-sm t-mid">Stocks coming up most in Indian investing forums on Reddit and in the news. Attention is not a reason to buy.</p>
    </div>
  );
}

async function BuzzGrid({ searchParamsPromise }: { searchParamsPromise: Promise<{ q?: string }> }) {
  const [{ items, sampleSize, newsSample, builtAt }, sp] = await Promise.all([
    getRedditBuzz(),
    searchParamsPromise,
  ]);
  const query = (sp.q ?? "").trim();
  const filtered = filterBuzz(items, query);

  if (!items.length) {
    return (
      <div className="surface p-8 text-center t-body t-muted">
        Feed is quiet right now. Check back in a few minutes.
      </div>
    );
  }

  return (
    <>
      <div className="max-w-xl">
        <InPageSearch placeholder="Filter trending tickers by symbol, name or sector…" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 t-caption t-muted">
        <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
          
          Scanned <span className="font-semibold text-fg">{sampleSize}</span> Reddit posts ·{" "}
          <span className="font-semibold text-fg">{newsSample}</span> news headlines · showing{" "}
          <span className="font-semibold text-fg">{filtered.length}</span>
          {query && <> of <span className="font-semibold text-fg">{items.length}</span></>} stocks
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" /> Updated {timeAgo(builtAt)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptySearchResult query={query} noun="trending tickers" suggestions={["RELIANCE", "TCS", "INFY"]} />
      ) : (
        <ol className="border-t border-border">
          {filtered.map((it) => <BuzzRow key={it.entry.symbol} item={it} rank={items.indexOf(it) + 1} />)}
        </ol>
      )}

      <p className="pt-4 t-caption">
        Aggregated from public Reddit data. For informational purposes only. Not investment advice.
      </p>
    </>
  );
}

function filterBuzz(items: BuzzItem[], query: string): BuzzItem[] {
  if (!query) return items;
  const n = query.toLowerCase();
  return items.filter((it) =>
    it.entry.symbol.toLowerCase().includes(n) ||
    it.entry.name.toLowerCase().includes(n) ||
    (it.entry.sector?.toLowerCase().includes(n) ?? false)
  );
}

function BuzzRow({ item, rank }: { item: BuzzItem; rank: number }) {
  const { entry, mentions, upvotes, posts, news, newsCount } = item;
  const counts = [
    mentions > 0 && `${mentions} ${mentions === 1 ? "post" : "posts"}, ${compact(upvotes)} upvotes`,
    newsCount > 0 && `${newsCount} ${newsCount === 1 ? "headline" : "headlines"}`,
  ].filter(Boolean).join(" · ");
  const link = "block truncate py-0.5 text-sm t-mid hover:text-fg hover:underline";

  return (
    <li className="grid gap-x-8 gap-y-2 border-b border-hairline py-4 md:grid-cols-[300px_minmax(0,1fr)]">
      <div className="flex items-start gap-3">
        <span className="w-6 pt-1 text-right text-sm tabular-nums t-muted">{rank}</span>
        <StockLogo symbol={entry.symbol} sector={entry.sector} size="sm" />
        <div className="min-w-0">
          <Link href={`/stock/${entry.symbol}`} className="block truncate font-medium hover:underline">{entry.name}</Link>
          <p className="t-caption">{counts}</p>
        </div>
      </div>
      <ul className="min-w-0 pl-9 md:pl-0">
        {posts.slice(0, 2).map((p) => (
          <li key={p.id}><a href={p.url} target="_blank" rel="noopener noreferrer" className={link}>{p.title} <span className="t-muted">Reddit, {timeAgo(p.createdAt)}</span></a></li>
        ))}
        {news.slice(0, 3 - Math.min(2, posts.length)).map((n) => (
          <li key={n.url}><Link href={smartReaderHref(n.url, { publisherDomain: n.publisherDomain, title: n.title }).href} className={link}>{n.title} <span className="t-muted">{timeAgo(n.publishedAt)}</span></Link></li>
        ))}
      </ul>
    </li>
  );
}

function BuzzGridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <Skeleton key={i} className="h-72" />
      ))}
    </div>
  );
}
