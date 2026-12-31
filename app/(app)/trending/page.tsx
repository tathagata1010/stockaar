import { Suspense } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";
import { getRedditBuzz, type BuzzItem } from "@/lib/reddit-buzz";
import { smartReaderHref } from "@/lib/news/href";
import { StockLogo } from "@/components/StockLogo";
import { TalkRings } from "@/components/TalkRings";
import { Skeleton } from "@/components/Skeleton";
import { AppShell } from "@/components/shell/AppShell";
import { InPageSearch } from "@/components/InPageSearch";
import { EmptySearchResult } from "@/components/empty/EmptySearchResult";
import { PageFooter } from "@/components/PageFooter";
import { MoreItems } from "@/components/ui/More";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 60;

export const metadata = preview({
  title: "Trending Indian Stocks: Most Talked About on Reddit and in the News",
  description: "The most discussed Indian stocks right now, counted from Reddit posts and news headlines.",
  alternates: { canonical: "/trending" },
});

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
        <PageFooter page="trending" />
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
  const most = Math.max(...items.map((it) => it.mentions + it.newsCount), 1);

  if (!items.length) {
    return (
      <div className="card p-8 text-center text-sm t-muted">
        Nothing stands out right now. Check back in a few minutes.
      </div>
    );
  }

  const lead = items[0], said = lead.mentions + lead.newsCount, top = items.slice(0, 6);
  return (
    <>
      {/* A ring of one or two dots says nothing, so a quiet day has no picture. */}
      {!query && top.length > 2 && said > 3 && (
        <section className="card p-4 sm:p-5">
          <h2 className="font-medium leading-snug">{items[1] && items[1].mentions + items[1].newsCount === said ? `${lead.entry.name} and ${items[1].entry.name} came up most: ${said} times each` : `${lead.entry.name} came up most: ${said} times`} in {sampleSize + newsSample} {sampleSize && newsSample ? "posts and headlines" : sampleSize ? "posts" : "headlines"}.</h2>
          <p className="mb-3 mt-0.5 text-sm t-mid">Each dot is one {sampleSize && newsSample ? "post or headline" : sampleSize ? "post" : "headline"} that names the company. Tap a company to read them.</p>
          <TalkRings list={top.map((t) => ({ s: t.entry.symbol, n: t.entry.name, posts: t.mentions, headlines: t.newsCount }))} />
        </section>
      )}
      <div className="max-w-xl">
        <InPageSearch placeholder="Filter by name or sector" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 t-caption t-muted">
        <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
          Counted from {[sampleSize && `${sampleSize} Reddit posts`, newsSample && `${newsSample} news headlines`].filter(Boolean).join(" and ")}.
          {query && ` ${filtered.length} of ${items.length} stocks match.`}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" /> Updated {timeAgo(builtAt)}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptySearchResult query={query} noun="stocks" suggestions={["RELIANCE", "TCS", "INFY"]} />
      ) : (
        <MoreItems key={query} first={10} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((it) => <BuzzRow key={it.entry.symbol} item={it} rank={items.indexOf(it) + 1} most={most} />)}
        </MoreItems>
      )}

      <p className="pt-4 t-caption">
        Counted from public posts and headlines. For informational purposes only. Not investment advice.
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

function BuzzRow({ item, rank, most }: { item: BuzzItem; rank: number; most: number }) {
  const { entry, mentions, upvotes, posts, news, newsCount } = item;
  const counts = [
    mentions > 0 && `${mentions} ${mentions === 1 ? "post" : "posts"}, ${compact(upvotes)} upvotes`,
    newsCount > 0 && `${newsCount} ${newsCount === 1 ? "headline" : "headlines"}`,
  ].filter(Boolean).join(" · ");
  const link = "block truncate py-0.5 text-sm t-mid hover:text-fg hover:underline";

  return (
    <li id={`talk-${entry.symbol}`} className="card min-w-0 scroll-mt-20 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="w-5 text-center text-sm font-semibold tabular-nums t-muted">{rank}</span>
        <StockLogo symbol={entry.symbol} sector={entry.sector} size="sm" />
        <div className="min-w-0 flex-1">
          <Link prefetch={false} href={`/stock/${encodeURIComponent(entry.symbol)}`} className="block truncate font-semibold hover:underline max-sm:-my-2 max-sm:py-2">{entry.name}</Link>
          <p className="t-caption">{counts}</p>
        </div>
        <span aria-hidden className="h-2 w-20 shrink-0 rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d4" style={{ width: `${Math.max(4, ((mentions + newsCount) / most) * 100)}%` }} /></span>
      </div>
      <ul className="mt-3 min-w-0">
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
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {Array.from({ length: 9 }).map((_, i) => (
        <Skeleton key={i} className="h-72" />
      ))}
    </div>
  );
}
