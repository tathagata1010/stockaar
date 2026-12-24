import Link from "next/link";
import type { NewsItem } from "@/lib/news";
import { smartReaderHref } from "@/lib/news/href";
import { FreshnessStamp } from "@/components/ui/FreshnessStamp";

type Bucket = "markets" | "earnings" | "ipos" | "global";

function classify(title: string): Bucket {
  const t = title.toLowerCase();
  if (/\bipo\b|listing|dr?hp|red herring|price band|subscribed|lot size/.test(t)) return "ipos";
  if (/q[1-4]\b|earnings|results|profit|revenue|ebitda|guidance|consensus|beats|misses/.test(t)) return "earnings";
  if (/\b(us|fed|china|europe|global|dollar|opec|treasury|imf|world bank|crude|brent|nasdaq|dow)\b/.test(t)) return "global";
  return "markets";
}

const RAIL_CONFIG: {
  key: Bucket;
  title: string;
}[] = [
  { key: "markets", title: "Markets" },
  { key: "earnings", title: "Earnings" },
  { key: "ipos", title: "IPOs" },
  { key: "global", title: "Global" },
];

export function NewsSideRail({ items }: { items: NewsItem[] }) {
  const buckets: Record<Bucket, NewsItem[]> = { markets: [], earnings: [], ipos: [], global: [] };
  for (const n of items) buckets[classify(n.title)].push(n);

  return (
    <div className="space-y-4">
      {RAIL_CONFIG.map(({ key, title }) => {
        const list = buckets[key].slice(0, 3);
        if (list.length === 0) return null;
        return (
          <div key={key} className="card p-4">
            <h2 className="t-h3">{title}</h2>
            <ul className="divide-y divide-hairline">
              {list.map((n) => {
                const link = smartReaderHref(n.url, { publisherDomain: n.publisherDomain, title: n.title });
                return (
                  <li key={n.url}>
                    <Link
                      href={link.href}
                      className="group block py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-2 font-medium leading-snug group-hover:underline">
                          {n.title}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs t-muted">
                          <span className="truncate">{n.publisher}</span>
                          <span>·</span>
                          <FreshnessStamp ts={n.publishedAt} />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
