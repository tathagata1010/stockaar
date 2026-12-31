import Link from "next/link";
import { GuidePicture } from "@/components/GuidePicture";
import { getAllArticles } from "@/lib/learn";
import { getIndexFile } from "@/lib/market-days";
import { Disclaimer } from "@/components/Disclaimer";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const revalidate = 3600;

export const metadata = preview({
  title: "Learn: Indian Stock Market Guides",
  description: "Plain-English guides for Indian retail investors: opening a demat account, reading balance sheets, P/E ratios, options, mutual funds, and more.",
  alternates: { canonical: "/learn" },
  keywords: ["learn stock market India", "investing for beginners India", "Indian stock market guide", "demat account guide"],
});

const CATEGORY_TINTS: Record<string, string> = {
  Basics: "chip-brand",
  Markets: "chip-accent",
  Valuation: "chip-warning",
  Strategy: "chip-brand",
  Tax: "chip-warning",
  Fundamentals: "chip-accent",
};

export default async function LearnIndexPage() {
  const [articles, file] = await Promise.all([getAllArticles(), getIndexFile().catch(() => null)]), pe = file?.rows["nifty-50"]?.now.pe ?? null;

  return (
    <main>
      <section className="page-head">
        <h1 className="t-hero">
          Investing, explained simply
        </h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">
          Plain-English guides for Indian retail investors.<span className="max-sm:hidden"> From opening your first demat account to reading a balance sheet.</span>
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <Link
            key={a.slug}
            href={`/learn/${a.slug}`}
            className="group card card-link flex flex-col p-5"
          >
            <GuidePicture slug={a.slug} pe={pe} />
            <div className="flex items-center justify-between">
              <span className={cn("chip", CATEGORY_TINTS[a.category] ?? "chip-brand")}>{a.category}</span>
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Clock className="h-3 w-3" />
                {a.readTime}
              </span>
            </div>
            <h2 className="mt-3 text-lg font-semibold leading-snug">{a.title}</h2>
            <p className="mt-2 line-clamp-3 text-sm t-mid">{a.description}</p>
          </Link>
        ))}
      </section>

      {articles.length === 0 && (
        <p className="mt-8 card p-6 text-sm text-muted">
          No articles published yet.
        </p>
      )}

      <Disclaimer className="mt-10" />
    </main>
  );
}
