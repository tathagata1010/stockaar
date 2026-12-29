"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Newspaper, Zap, Globe2, Building2, TrendingUp, Radio } from "lucide-react";
import { StockLogo } from "@/components/StockLogo";
import { SourceBadge, type Source } from "@/components/ui/SourceBadge";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";
import { smartReaderHref } from "@/lib/news/href";
import type { Sector } from "@/lib/nse-symbols";

export type NewsFeedItem = {
  symbol: string;
  name: string;
  sector: Sector;
  title: string;
  url: string;
  publisher: string;
  publisherDomain?: string;
  publishedAt: number;
  imageUrl?: string;
  publisherIcon?: string;
  source?: Source;
  description?: string;
};

type Category = "all" | "markets" | "earnings" | "ipos" | "global";

const CATEGORIES: { key: Category; label: string; icon: typeof Zap }[] = [
  { key: "all", label: "All", icon: Radio },
  { key: "markets", label: "Markets", icon: TrendingUp },
  { key: "earnings", label: "Earnings", icon: Building2 },
  { key: "ipos", label: "IPOs", icon: Zap },
  { key: "global", label: "Global", icon: Globe2 },
];

function categorize(title: string): Category {
  const t = title.toLowerCase();
  if (/\bipo\b|listing|dr?hp|red herring|price band|subscribed|lot size/.test(t)) return "ipos";
  if (/q[1-4]\b|earnings|results|profit|revenue|ebitda|guidance|consensus|beats|misses/.test(t)) return "earnings";
  if (/\b(us|fed|china|europe|global|dollar|opec|treasury|imf|world bank|crude|brent|nasdaq|dow)\b/.test(t)) return "global";
  return "markets";
}

export function NewsFeedClient({ items }: { items: NewsFeedItem[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category>("all");
  const [buzzExpanded, setBuzzExpanded] = useState(false);

  const BUZZ_INITIAL = 12;

  useEffect(() => {
    setBuzzExpanded(false);
  }, [cat, q]);

  const { filtered, breaking, sub, connect, buzz } = useMemo(() => {
    const ql = q.trim().toLowerCase();

    let pool = items;
    if (cat !== "all") pool = pool.filter((n) => categorize(n.title) === cat);
    if (ql) {
      pool = pool.filter(
        (i) =>
          i.symbol.toLowerCase().includes(ql) ||
          i.name.toLowerCase().includes(ql) ||
          i.title.toLowerCase().includes(ql) ||
          i.publisher.toLowerCase().includes(ql),
      );
    }

    const breaking = ql ? null : pool.find((n) => n.imageUrl && n.description) ?? pool.find((n) => n.imageUrl) ?? null;
    const rest = breaking ? pool.filter((n) => n.url !== breaking.url) : pool;
    const sub = ql ? [] : rest.filter((n) => n.imageUrl).slice(0, 2);
    const subUrls = new Set(sub.map((s) => s.url));
    const connect = rest.filter((n) => !subUrls.has(n.url) && n.imageUrl).slice(0, 4);
    const connectUrls = new Set(connect.map((s) => s.url));
    const buzz = rest.filter((n) => !subUrls.has(n.url) && !connectUrls.has(n.url));

    return { filtered: pool, breaking, sub, connect, buzz };
  }, [q, cat, items]);

  return (
    <div className="space-y-6">
      <div className="space-y-3 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:space-y-0">
        <div role="group" aria-label="Kind of news" className="rail">
        {CATEGORIES.map(({ key, label, icon: Icon }) => {
          const active = cat === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCat(key)}
              aria-pressed={active}
              className="pill"
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
        </div>
        <div className="relative sm:ml-auto sm:min-w-[200px] sm:max-w-md sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 t-muted" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by company or word"
            className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-brand"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="card p-6 text-sm t-muted">
          No stories match your filters.
        </p>
      ) : (
        <div className="space-y-8">
          {breaking && (
            <section>
              <SectionHeader label="Top story" accent tone="brand" />
              <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <BreakingHero item={breaking} />
                {sub.length > 0 && (
                  <div className="grid gap-3 md:grid-rows-2">
                    {sub.map((s) => (
                      <SubBreakingCard key={s.url} item={s} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {connect.length > 0 && (
            <section>
              <SectionHeader label="Also today" tone="accent" />
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {connect.map((n) => (
                  <li key={n.url}>
                    <ConnectCard item={n} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {buzz.length > 0 && (
            <section>
              <SectionHeader label="More headlines" tone="muted" count={buzz.length} />
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {(buzzExpanded ? buzz : buzz.slice(0, BUZZ_INITIAL)).map((n) => (
                  <li key={n.url}>
                    <NewsCard item={n} />
                  </li>
                ))}
              </ul>
              {buzz.length > BUZZ_INITIAL && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setBuzzExpanded((v) => !v)}
                    className="btn-ghost"
                  >
                    {buzzExpanded ? "Show fewer" : `Show all ${buzz.length}`}
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}

    </div>
  );
}

/** A publisher can refuse a picture. The space then stays plain instead of showing a broken one. */
function Picture({ src, className }: { src: string; alt: string; className: string; loading: "lazy" }) {
  const [failed, setFailed] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element
  return failed ? <span aria-hidden className={`flex items-center justify-center bg-bg-2 ${className}`}><Newspaper className="h-5 w-5 t-muted" /></span> : <img src={src} alt="" className={className} loading="lazy" onError={() => setFailed(true)} />;
}

function SectionHeader({
  label,
  count,
  tone = "muted",
  accent,
}: {
  label: string;
  count?: number;
  tone?: "muted" | "brand" | "accent";
  accent?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="t-h2">{label}</h2>
      {typeof count === "number" && (
        <span className="rounded-md bg-card px-1.5 py-0.5 t-label ring-1 ring-hairline">{count}</span>
      )}
    </div>
  );
}

function NewsMeta({ item }: { item: NewsFeedItem }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {item.symbol ? (
        <span className="inline-flex items-center rounded-md bg-brand/15 px-1.5 py-0.5 t-label text-brand ring-1 ring-brand/30">
          {item.symbol}
        </span>
      ) : null}
      <SourceBadge source={item.source ?? "web"} label={item.publisher} iconUrl={item.publisherIcon} />
      <FreshnessStamp ts={item.publishedAt} />
    </div>
  );
}

function BreakingHero({ item }: { item: NewsFeedItem }) {
  const link = smartReaderHref(item.url, { publisherDomain: item.publisherDomain, title: item.title });
  return (
    <Link
      href={link.href}
      className="group/hero card flex flex-col overflow-hidden"
    >
      <div className="relative aspect-[16/8] w-full overflow-hidden">
        {item.imageUrl ? (
          <Picture
            src={item.imageUrl}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full bg-bg-2" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <NewsMeta item={item} />
        <div className="text-lg font-semibold leading-snug text-fg md:text-xl">{item.title}</div>
        {item.description && (
          <p className="line-clamp-3 text-[13px] leading-relaxed t-muted">{item.description}</p>
        )}
        <div className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-medium text-brand">
          Read it here
          <ArrowUpRight className="h-3.5 w-3.5" />
        </div>
      </div>
    </Link>
  );
}

function SubBreakingCard({ item }: { item: NewsFeedItem }) {
  const link = smartReaderHref(item.url, { publisherDomain: item.publisherDomain, title: item.title });
  return (
    <Link
      href={link.href}
      className="group/sub card flex overflow-hidden"
    >
      <div className="relative aspect-square w-32 shrink-0 overflow-hidden">
        {item.imageUrl ? (
          <Picture
            src={item.imageUrl}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full bg-bg-2" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
        <div className="line-clamp-3 text-sm font-semibold leading-snug text-fg group-hover/sub:underline">
          {item.title}
        </div>
        <NewsMeta item={item} />
      </div>
    </Link>
  );
}

function ConnectCard({ item }: { item: NewsFeedItem }) {
  const link = smartReaderHref(item.url, { publisherDomain: item.publisherDomain, title: item.title });
  return (
    <Link
      href={link.href}
      className="group/card card flex overflow-hidden"
    >
      <div className="relative aspect-square w-28 shrink-0 overflow-hidden sm:w-32">
        {item.imageUrl ? (
          <Picture
            src={item.imageUrl}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full bg-bg-2" />
        )}
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-2 p-3">
        <div className="line-clamp-3 text-sm font-semibold leading-snug text-fg group-hover/card:underline">
          {item.title}
        </div>
        <NewsMeta item={item} />
      </div>
    </Link>
  );
}

function NewsCard({ item }: { item: NewsFeedItem }) {
  const link = smartReaderHref(item.url, { publisherDomain: item.publisherDomain, title: item.title });
  return (
    <Link
      href={link.href}
      className="group/card card flex items-start gap-3 overflow-hidden p-3.5"
    >

      {item.imageUrl ? (
        <Picture
          src={item.imageUrl}
          alt=""
          className="relative h-14 w-14 shrink-0 rounded-md border border-hairline object-cover sm:h-16 sm:w-16"
          loading="lazy"
        />
      ) : item.symbol ? (
        <span className="relative shrink-0">
          <StockLogo symbol={item.symbol} sector={item.sector} size="sm" />
        </span>
      ) : (
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-bg-2 ring-1 ring-hairline">
          <Newspaper className="h-4 w-4 t-muted" />
        </span>
      )}

      <div className="relative min-w-0 flex-1">
        <NewsMeta item={item} />
        <div className="mt-1.5 line-clamp-3 text-sm font-semibold leading-snug text-fg group-hover/card:underline">
          {item.title}
        </div>
      </div>

      <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 t-muted transition-colors duration-fast ease-out group-hover/card:text-brand" />
    </Link>
  );
}
