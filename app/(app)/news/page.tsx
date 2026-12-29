import { getMarketNews } from "@/lib/news";
import { NewsFeedClient, type NewsFeedItem } from "@/components/NewsFeedClient";
import { NewsSideRail } from "@/components/NewsSideRail";
import { PageFooter } from "@/components/PageFooter";
import { preview } from "@/lib/seo";

export const revalidate = 900;

export const metadata = preview({
  title: "Indian Market News: Latest NSE and BSE Headlines",
  description: "Latest news from Indian stock markets — NSE, BSE, earnings, IPOs, RBI policy, and global cues that move Indian stocks.",
  alternates: { canonical: "/news" },
  keywords: ["Indian stock market news", "NSE news", "BSE news today", "share market news India"],
});

export default async function NewsPage() {
  const news = await getMarketNews(200);

  const items: NewsFeedItem[] = news.map((n) => ({
    symbol: "",
    name: "Indian markets",
    sector: "Other",
    title: n.title,
    url: n.url,
    publisher: n.publisher,
    publisherDomain: n.publisherDomain,
    publishedAt: n.publishedAt,
    imageUrl: n.imageUrl,
    publisherIcon: n.publisherIcon,
    source: n.source,
    description: n.description,
  }));

  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">News</h1>
        <p className="mt-1 text-sm t-mid">Headlines that matter to Indian markets, newest first.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <NewsFeedClient items={items} />
          <PageFooter page="news" />
        </div>
        <aside className="hidden lg:sticky lg:top-20 lg:block lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
          <NewsSideRail items={news} />
        </aside>
      </div>
    </main>
  );
}
