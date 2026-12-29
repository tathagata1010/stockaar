import { siteUrl } from "./seo";
import { redis } from "./redis";
import { NSE_SYMBOLS, type SymbolEntry } from "./nse-symbols";
import { getMarketNews } from "./news";
import { extractSymbols } from "./mentions";
import type { NewsItem } from "./news";

export type BuzzPost = {
  id: string;
  title: string;
  url: string;
  subreddit: string;
  ups: number;
  comments: number;
  createdAt: number;
};

export type BuzzNews = {
  title: string;
  url: string;
  publisher: string;
  publisherDomain?: string;
  publishedAt: number;
};

export type BuzzItem = {
  entry: SymbolEntry;
  score: number;
  redditScore: number;
  newsScore: number;
  mentions: number;
  upvotes: number;
  comments: number;
  newsCount: number;
  topPost: BuzzPost;
  posts: BuzzPost[];
  news: BuzzNews[];
};

export type BuzzPayload = {
  builtAt: number;
  items: BuzzItem[];
  sampleSize: number;
  newsSample: number;
};

const FRESH_KEY = "buzz:reddit:v3:fresh";
const STABLE_KEY = "buzz:reddit:v3:stable";
const FRESH_TTL_SEC = 15 * 60;
const SUBS = ["IndianStockMarket", "IndiaInvestments", "DalalStreetTalks", "StockMarketIndia"];
const UA = `bazaardots/1.0 (+${siteUrl()})`;

// Per-headline weight relative to (1 upvote + 0 comments). News carries more signal
// than a single upvote because editorial pickup means broader reach.
const NEWS_HEADLINE_WEIGHT = 25;

const ENTRY_BY_SYMBOL = new Map(NSE_SYMBOLS.map((e) => [e.symbol, e]));

type RawPost = BuzzPost & { selftext: string; sub: string };

async function fetchSubreddit(sub: string): Promise<RawPost[]> {
  const url = `https://www.reddit.com/r/${sub}/hot.json?limit=75&raw_json=1`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      next: { revalidate: 0 },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const children = (data?.data?.children ?? []) as Array<{ data: Record<string, unknown> }>;
    return children
      .map((c) => c.data)
      .filter((d) => !d.stickied && !d.over_18)
      .map((d) => ({
        id: String(d.id ?? ""),
        title: String(d.title ?? ""),
        url: `https://www.reddit.com${String(d.permalink ?? "")}`,
        subreddit: sub,
        sub,
        ups: Number(d.ups ?? d.score ?? 0),
        comments: Number(d.num_comments ?? 0),
        createdAt: Number(d.created_utc ?? 0) * 1000,
        selftext: String(d.selftext ?? ""),
      }))
      .filter((p) => p.id && p.title);
  } catch {
    return [];
  }
}

async function rebuild(): Promise<BuzzPayload> {
  const [lists, news] = await Promise.all([
    Promise.all(SUBS.map(fetchSubreddit)),
    getMarketNews(80).catch(() => [] as NewsItem[]),
  ]);
  const all = lists.flat();
  const seen = new Set<string>();
  const posts = all.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));

  const bySym = new Map<string, BuzzItem>();
  const now = Date.now();

  for (const p of posts) {
    const hits = extractSymbols(`${p.title}\n${p.selftext.slice(0, 4000)}`);
    if (hits.size === 0) continue;
    const ageHr = Math.max(0, (now - p.createdAt) / 3_600_000);
    const decay = Math.max(0.2, 1 - ageHr / 72);
    const weight = (p.ups + 2 * p.comments) * decay;

    const postLite: BuzzPost = {
      id: p.id, title: p.title, url: p.url, subreddit: p.sub,
      ups: p.ups, comments: p.comments, createdAt: p.createdAt,
    };

    for (const sym of hits) {
      const entry = ENTRY_BY_SYMBOL.get(sym);
      if (!entry) continue;
      const existing = bySym.get(sym);
      if (existing) {
        existing.redditScore += weight;
        existing.score += weight;
        existing.mentions += 1;
        existing.upvotes += p.ups;
        existing.comments += p.comments;
        existing.posts.push(postLite);
        if (postLite.ups > existing.topPost.ups) existing.topPost = postLite;
      } else {
        bySym.set(sym, {
          entry,
          score: weight,
          redditScore: weight,
          newsScore: 0,
          mentions: 1,
          upvotes: p.ups,
          comments: p.comments,
          newsCount: 0,
          topPost: postLite,
          posts: [postLite],
          news: [],
        });
      }
    }
  }

  // News signal: count headlines mentioning each tracked symbol/name, fold into score.
  for (const n of news) {
    const hits = extractSymbols(n.title);
    if (hits.size === 0) continue;
    const ageHr = Math.max(0, (now - n.publishedAt) / 3_600_000);
    const decay = Math.max(0.2, 1 - ageHr / 48);
    const weight = NEWS_HEADLINE_WEIGHT * decay;
    const lite: BuzzNews = {
      title: n.title,
      url: n.url,
      publisher: n.publisher,
      publisherDomain: n.publisherDomain,
      publishedAt: n.publishedAt,
    };
    for (const sym of hits) {
      const entry = ENTRY_BY_SYMBOL.get(sym);
      if (!entry) continue;
      const existing = bySym.get(sym);
      if (existing) {
        existing.score += weight;
        existing.newsScore += weight;
        existing.newsCount += 1;
        if (existing.news.length < 5) existing.news.push(lite);
      } else {
        bySym.set(sym, {
          entry,
          score: weight,
          redditScore: 0,
          newsScore: weight,
          mentions: 0,
          upvotes: 0,
          comments: 0,
          newsCount: 1,
          topPost: {
            id: lite.url, title: lite.title, url: lite.url, subreddit: lite.publisher,
            ups: 0, comments: 0, createdAt: lite.publishedAt,
          },
          posts: [],
          news: [lite],
        });
      }
    }
  }

  const items = Array.from(bySym.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 40)
    .map((it) => ({
      ...it,
      posts: it.posts.sort((a, b) => b.ups - a.ups).slice(0, 5),
      news: it.news.sort((a, b) => b.publishedAt - a.publishedAt).slice(0, 5),
    }));

  return { builtAt: now, items, sampleSize: posts.length, newsSample: news.length };
}

export async function getRedditBuzz(): Promise<BuzzPayload> {
  // Stale-while-revalidate: serve stable cache immediately, kick off rebuild if stale.
  const [fresh, stable] = await Promise.all([
    redis.get<BuzzPayload>(FRESH_KEY).catch(() => null),
    redis.get<BuzzPayload>(STABLE_KEY).catch(() => null),
  ]);
  if (fresh?.items?.length) return fresh;
  if (stable?.items?.length) {
    // Fire-and-forget background refresh; don't await.
    void refreshBuzz().catch(() => {});
    return stable;
  }
  return refreshBuzz();
}

export async function refreshBuzz(): Promise<BuzzPayload> {
  const built = await rebuild();
  if (built.items.length) {
    await Promise.all([
      redis.set(FRESH_KEY, built, { ex: FRESH_TTL_SEC }).catch(() => {}),
      redis.set(STABLE_KEY, built).catch(() => {}),
    ]);
  }
  return built;
}
