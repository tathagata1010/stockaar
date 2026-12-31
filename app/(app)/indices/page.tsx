import Link from "next/link";
import { Regroup } from "@/components/anim/Regroup";
import { IndexTable, type IndexListRow } from "@/components/market/IndexTable";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { returnsOf, valuation, type IndexFile } from "@/lib/index-days";
import { indexHref } from "@/lib/index-links";
import { getIndexFile, oncePer } from "@/lib/market-days";
import { dateOf } from "@/lib/market-view";
import { indicesOf } from "@/lib/regroup";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

const listOf = oncePer((file: IndexFile): IndexListRow[] => Object.entries(file.rows).flatMap(([slug, r]) => {
  const level = r.d.at(-1);
  if (!level) return [];
  const closes = r.d.filter((v): v is number => v !== null), step = Math.max(1, (closes.length - 1) / 29);
  const v = valuation(file, slug);
  return [{ slug, href: indexHref(slug), n: r.n, g: r.g, level, ...returnsOf(file, slug), pe: r.now.pe, place: v?.place ?? null, dy: r.now.dy, spark: Array.from({ length: Math.min(30, closes.length) }, (_, i) => Number(closes[Math.round(i * step)].toPrecision(4))) }];
}));

export async function generateMetadata() {
  const n = listOf(await getIndexFile()).length;
  return preview({
    title: "All NSE Indices: Returns, P/E and Dividend Yield",
    description: `${n} NSE indices in one table: Nifty 50, midcap, smallcap, every sector, theme and strategy, with returns, P/E against its own past, dividend yield and the stocks inside.`,
    alternates: { canonical: "/indices" },
  });
}

export default async function IndicesPage() {
  const file = await getIndexFile();
  const rows = listOf(file);
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">All NSE indices</h1>
        <p className="mt-1.5 text-sm t-mid">{rows.length} indices with their returns and what you pay for their profits.<span className="max-sm:hidden"> Open one to see the stocks inside. To see them against each other, use the <Link href="/rotation" className="text-fg underline underline-offset-4">rotation map</Link>.</span></p>
      </div>
      <MarketTabs active="indices" />
      {rows.length > 20 && <section className="card mb-6 p-4 sm:p-5"><Regroup data={indicesOf(rows)} label="Over" noun="index" className="h-[230px]" /></section>}
      <IndexTable rows={rows} />
      <p className="mt-2 t-caption">Closing figures of {dateOf(file.days.at(-1)!)}, from NSE. Returns leave out dividends. &ldquo;P/E against its past&rdquo; is the share of weeks since April 2021 on which the index was cheaper than now.</p>
      <details className="card mt-5 p-4"><summary className="cursor-pointer font-medium">Every index, A to Z</summary>
        <ul className="mt-2 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{[...rows].sort((a, b) => a.n.localeCompare(b.n)).map((r) => <li key={r.slug}><Link href={r.href} prefetch={false} className="flex min-h-10 items-center text-sm hover:underline">{r.n}</Link></li>)}</ul>
      </details>
      <PageFooter page="indices" />
    </main>
  );
}
