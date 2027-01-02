import type { MetadataRoute } from "next";
import { ALL_SECTORS, NSE_SYMBOLS } from "@/lib/nse-symbols";
import { indexHref } from "@/lib/index-links";
import { getIndexFile } from "@/lib/market-days";
import { INDICES } from "@/lib/market";
import { getAllArticles } from "@/lib/learn";
import { CALCS } from "@/lib/calc";
import { getIssues } from "@/lib/ipo-data";
import { ipoHref, pagesOf } from "@/lib/ipo-page";
import { getFundBook } from "@/lib/funds/data";
import { SCANS } from "@/lib/scans";
import { getScanData } from "@/lib/scan-data";
import { THEMES } from "@/lib/themes";
import { getInvestors, mayBeListed } from "@/lib/investors";
import { sitemapUrl } from "@/lib/seo";
import { POPULAR_COMPARISONS, compareSlug } from "@/lib/compare";

const STATIC_ROUTES: { path: string; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1.0 },
  { path: "/pricing", changeFrequency: "weekly", priority: 0.9 },
  { path: "/learn", changeFrequency: "weekly", priority: 0.9 },
  { path: "/dashboard", changeFrequency: "hourly", priority: 0.8 },
  { path: "/hot-stocks", changeFrequency: "hourly", priority: 0.8 },
  { path: "/screener", changeFrequency: "daily", priority: 0.7 },
  { path: "/anomalies", changeFrequency: "hourly", priority: 0.6 },
  { path: "/sectors", changeFrequency: "daily", priority: 0.6 },
  { path: "/news", changeFrequency: "hourly", priority: 0.6 },
  { path: "/calendar", changeFrequency: "daily", priority: 0.5 },
  { path: "/trending", changeFrequency: "hourly", priority: 0.6 },
  { path: "/stocks", changeFrequency: "weekly", priority: 0.8 },
  { path: "/watch", changeFrequency: "daily", priority: 0.9 },
  { path: "/flows", changeFrequency: "daily", priority: 0.9 },
  { path: "/ipos", changeFrequency: "daily", priority: 0.9 },
  { path: "/futures", changeFrequency: "daily", priority: 0.9 },
  { path: "/warnings", changeFrequency: "daily", priority: 0.9 },
  { path: "/world", changeFrequency: "hourly", priority: 0.8 },
  { path: "/you", changeFrequency: "weekly", priority: 0.8 },
  { path: "/dots", changeFrequency: "daily", priority: 0.9 },
  { path: "/funds", changeFrequency: "daily", priority: 0.9 },
  { path: "/funds/find", changeFrequency: "daily", priority: 0.8 },
  { path: "/funds/compare", changeFrequency: "daily", priority: 0.7 },
  { path: "/calculators", changeFrequency: "weekly", priority: 0.9 },
  { path: "/today", changeFrequency: "daily", priority: 0.8 },
  { path: "/play", changeFrequency: "daily", priority: 0.9 },
  { path: "/2026", changeFrequency: "daily", priority: 0.9 },
  { path: "/tools/basket", changeFrequency: "monthly", priority: 0.8 },
  { path: "/concalls", changeFrequency: "daily", priority: 0.9 },
  { path: "/investors", changeFrequency: "weekly", priority: 0.9 },
  { path: "/materials", changeFrequency: "daily", priority: 0.8 },
  { path: "/themes", changeFrequency: "daily", priority: 0.9 },
  { path: "/tools/priced-in", changeFrequency: "weekly", priority: 0.8 },
  { path: "/map", changeFrequency: "daily", priority: 0.8 },
  { path: "/market", changeFrequency: "daily", priority: 0.8 },
  { path: "/mood", changeFrequency: "daily", priority: 0.9 },
  { path: "/rotation", changeFrequency: "daily", priority: 0.9 },
  { path: "/valuation", changeFrequency: "daily", priority: 0.9 },
  { path: "/volume", changeFrequency: "daily", priority: 0.8 },
  { path: "/indices", changeFrequency: "daily", priority: 0.9 },
  { path: "/etfs", changeFrequency: "daily", priority: 0.8 },
  { path: "/shapes", changeFrequency: "weekly", priority: 0.8 },
  { path: "/week", changeFrequency: "daily", priority: 0.8 },
  { path: "/results", changeFrequency: "daily", priority: 0.8 },
  { path: "/announcements", changeFrequency: "hourly", priority: 0.7 },
  { path: "/pictures", changeFrequency: "daily", priority: 0.8 },
  { path: "/connect", changeFrequency: "monthly", priority: 0.6 },
  { path: "/scans", changeFrequency: "daily", priority: 0.9 },
  { path: "/scans/match", changeFrequency: "daily", priority: 0.7 },
  { path: "/tools/returns", changeFrequency: "monthly", priority: 0.8 },
  { path: "/compare", changeFrequency: "weekly", priority: 0.7 },
  { path: "/guidance", changeFrequency: "daily", priority: 0.6 },
  { path: "/tools/sip-calculator", changeFrequency: "monthly", priority: 0.8 },
  { path: "/tools/capital-gains-tax-calculator", changeFrequency: "monthly", priority: 0.8 },
  { path: "/tools/doctor", changeFrequency: "monthly", priority: 0.6 },
  { path: "/tools/portfolio", changeFrequency: "monthly", priority: 0.8 },
  { path: "/tools/rsi", changeFrequency: "monthly", priority: 0.5 },
  { path: "/tools/stock-check", changeFrequency: "monthly", priority: 0.5 },
  { path: "/about", changeFrequency: "monthly", priority: 0.4 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.4 },
  { path: "/ideas", changeFrequency: "weekly", priority: 0.4 },
  { path: "/disclaimer", changeFrequency: "yearly", priority: 0.2 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.2 },
  { path: "/refund-policy", changeFrequency: "yearly", priority: 0.2 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Google re-reads a page when this date moves and stops believing it when nothing changed, so it is the day the figures are from.
  const at = (await getScanData().catch(() => null))?.snap.asOf, fresh = at ? { lastModified: new Date(at) } : {};
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: sitemapUrl(r.path),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  const stockEntries: MetadataRoute.Sitemap = NSE_SYMBOLS.map((s) => ({
    url: sitemapUrl(`/stock/${s.symbol}`),
    changeFrequency: "hourly",
    priority: 0.7,
  }));

  const indexEntries: MetadataRoute.Sitemap = [
    ...INDICES.map((i) => i.slug as string),
    // The headline indices are above under their own names; the rest come from NSE's daily file.
    ...Object.keys((await getIndexFile()).rows).filter((s) => indexHref(s) === `/indices/${s}` && !INDICES.some((i) => i.slug === s)),
  ].map((slug, i) => ({
    url: sitemapUrl(`/indices/${slug}`),
    changeFrequency: "daily",
    priority: i < INDICES.length ? 0.8 : 0.6,
  }));

  const compareEntries: MetadataRoute.Sitemap = POPULAR_COMPARISONS.map(([a, b]) => ({
    url: sitemapUrl(`/compare/${compareSlug(a, b)}`),
    changeFrequency: "daily",
    priority: 0.6,
  }));

  const investorEntries: MetadataRoute.Sitemap = (await getInvestors().catch(() => [])).filter(mayBeListed).map((i) => ({ url: sitemapUrl(`/investors/${i.slug}`), changeFrequency: "weekly", priority: 0.6 }));
  const themeEntries: MetadataRoute.Sitemap = THEMES.map((t) => ({ url: sitemapUrl(`/themes/${t.id}`), changeFrequency: "daily", priority: 0.8 }));
  const sectorEntries: MetadataRoute.Sitemap = ALL_SECTORS.filter((s) => s !== "Other").map((s) => ({ url: sitemapUrl(`/sectors/${s}`), changeFrequency: "daily", priority: 0.7 }));
  const scanEntries: MetadataRoute.Sitemap = SCANS.map((s) => ({
    url: sitemapUrl(`/scans/${s.id}`),
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const calculatorEntries: MetadataRoute.Sitemap = CALCS.filter((c) => !c.href).map((c) => ({ url: sitemapUrl(`/calculators/${c.id}`), changeFrequency: "monthly", priority: 0.8 }));
  const issues = await getIssues().catch(() => null);
  const ipoEntries: MetadataRoute.Sitemap = issues ? pagesOf(issues).map((i) => ({ url: sitemapUrl(ipoHref(i)), lastModified: new Date(`${issues.day}T12:30:00Z`), changeFrequency: "daily", priority: i.on ? 0.7 : 0.8 })) : [];
  const book = await getFundBook().catch(() => null);
  // Fund prices come once a day, in the evening.
  const priced = book ? { lastModified: new Date(`${book.day}T17:30:00Z`) } : {};
  const fundEntries: MetadataRoute.Sitemap = book ? [
    ...book.kinds.map((k) => ({ url: sitemapUrl(`/funds/category/${k.id}`), ...priced, changeFrequency: "daily" as const, priority: 0.8 })),
    ...book.houses.map((h) => ({ url: sitemapUrl(`/funds/house/${h.slug}`), ...priced, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...book.funds.map((f) => ({ url: sitemapUrl(`/funds/${f.id}`), ...priced, changeFrequency: "daily" as const, priority: 0.7 })),
  ] : [];
  let learnEntries: MetadataRoute.Sitemap = [];
  try {
    const articles = await getAllArticles();
    learnEntries = articles.map((a) => ({
      url: sitemapUrl(`/learn/${a.slug}`),
      lastModified: a.publishedAt ? new Date(a.publishedAt) : undefined,
      changeFrequency: "monthly",
      priority: 0.6,
    }));
  } catch {}

  const daily = [...staticEntries.filter((e) => e.changeFrequency === "daily" || e.changeFrequency === "hourly"), ...indexEntries, ...themeEntries, ...sectorEntries, ...scanEntries, ...stockEntries, ...compareEntries].map((e) => ({ ...e, ...fresh }));
  return [...daily, ...staticEntries.filter((e) => e.changeFrequency !== "daily" && e.changeFrequency !== "hourly"), ...investorEntries, ...ipoEntries, ...calculatorEntries, ...fundEntries, ...learnEntries];
}
