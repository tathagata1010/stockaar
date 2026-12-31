import { APP_NAME } from "@/lib/constants";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GuidePicture } from "@/components/GuidePicture";
import { getAllArticles, getArticle } from "@/lib/learn";
import { getIndexFile } from "@/lib/market-days";
import { Disclaimer } from "@/components/Disclaimer";
import { SendRow } from "@/components/share/SendRow";
import { jsonLdText, preview, siteUrl } from "@/lib/seo";
import { ArrowLeft, Clock, Calendar } from "lucide-react";

export const revalidate = 3600;

export async function generateStaticParams() {
  const all = await getAllArticles();
  return all.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const a = await getArticle(params.slug);
  if (!a) return {};
  const url = `/learn/${a.slug}`;
  return preview({
    title: a.title,
    description: a.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: a.title,
      description: a.description,
      url,
      publishedTime: a.publishedAt || undefined,
      authors: [APP_NAME],
      section: a.category,
    },
    keywords: [a.category, a.title, "Indian stock market guide", "investing India"],
  });
}

export default async function LearnArticlePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const article = await getArticle(params.slug);
  if (!article) notFound();
  const pe = (await getIndexFile().catch(() => null))?.rows["nifty-50"]?.now.pe ?? null;

  const pretty = (s: string) => {
    if (!s) return "";
    try { return new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }); }
    catch { return s; }
  };

  const site = siteUrl();
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.publishedAt || undefined,
    author: { "@type": "Organization", name: APP_NAME },
    publisher: {
      "@type": "Organization",
      name: APP_NAME,
      logo: { "@type": "ImageObject", url: `${site}/icon-512.png` },
    },
    mainEntityOfPage: `${site}/learn/${article.slug}`,
    articleSection: article.category,
  };

  return (
    <main className="mx-auto max-w-3xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdText(articleJsonLd) }}
      />
      <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm t-muted hover:text-fg">
        <ArrowLeft className="h-3.5 w-3.5" />
        All guides
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="chip">{article.category}</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{article.readTime}</span>
          {article.publishedAt && (
            <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{pretty(article.publishedAt)}</span>
          )}
        </div>
        <h1 className="mt-3 t-display">{article.title}</h1>
        <p className="mt-3 text-lg leading-relaxed t-mid">{article.description}</p>
      </header>

      <GuidePicture alone slug={article.slug} pe={pe} />

      <article
        className="learn-prose mt-8"
        dangerouslySetInnerHTML={{ __html: article.html }}
      />

      <SendRow title={article.title} />
      <Disclaimer className="mt-4" />

      {/* Inline scoped typography for the rendered markdown */}
      <style>{`
        .learn-prose { color: rgb(var(--fg)); line-height: 1.75; font-size: 1.0625rem; }
        .learn-prose h2 { font-size: 1.375rem; font-weight: 600; letter-spacing: -0.01em; margin-top: 2.25rem; margin-bottom: 1rem; }
        .learn-prose h3 { font-size: 1.1rem; font-weight: 600; margin-top: 1.75rem; margin-bottom: 0.75rem; }
        .learn-prose p { margin-top: 1rem; margin-bottom: 1rem; }
        .learn-prose ul, .learn-prose ol { margin: 1rem 0 1rem 1.25rem; }
        .learn-prose ul { list-style: disc; }
        .learn-prose ol { list-style: decimal; }
        .learn-prose li { margin-top: 0.4rem; }
        .learn-prose li > p { margin: 0; }
        .learn-prose strong { font-weight: 700; color: inherit; }
        .learn-prose code { background: rgb(var(--bg-2)); padding: 0.15rem 0.4rem; border-radius: 0.35rem; font-size: 0.9em; }
        .learn-prose pre { background: rgb(var(--bg-2)); padding: 1rem; border-radius: 0.75rem; overflow-x: auto; margin: 1.25rem 0; font-size: 0.9rem; line-height: 1.5; }
        .learn-prose pre code { background: transparent; padding: 0; }
        .learn-prose table { width: 100%; border-collapse: collapse; margin: 1.25rem 0; font-size: 0.95rem; }
        .learn-prose th, .learn-prose td { text-align: left; padding: 0.6rem 0.75rem; border-bottom: 1px solid rgb(var(--border)); }
        .learn-prose th { font-weight: 600; color: rgb(var(--text-mid)); font-size: 0.85rem; }
        .learn-prose blockquote { border-left: 3px solid rgb(var(--border-strong)); padding-left: 1rem; margin: 1rem 0; color: rgb(var(--text-mid)); }
        .learn-prose a { color: rgb(var(--fg)); text-decoration: underline; text-underline-offset: 2px; }
        .learn-prose hr { border: 0; border-top: 1px solid rgb(var(--border)); margin: 2rem 0; }
      `}</style>
    </main>
  );
}
