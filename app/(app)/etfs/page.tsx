import Link from "next/link";
import { EtfTable } from "@/components/market/EtfTable";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { etfRows, THIN } from "@/lib/etfs";
import { returnsOf } from "@/lib/index-days";
import { getEtfDays, getIndexFile } from "@/lib/market-days";
import { dateOf } from "@/lib/market-view";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "All NSE ETFs: Returns, Liquidity and Which Track Best",
  description: "Every ETF on NSE: Nifty, sector, gold, silver, bond and global funds, with returns, how easy each is to sell, and how closely it followed its index. Free, no login.",
  alternates: { canonical: "/etfs" },
});

export default async function EtfsPage() {
  const [file, days] = await Promise.all([getIndexFile(), getEtfDays()]);
  const rows = etfRows(days, (slug) => (file.rows[slug] ? returnsOf(file, slug).y1 : null));
  const thin = rows.filter((r) => r.usual < THIN).length;
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">ETFs</h1>
        <p className="mt-1.5 text-sm t-mid">Funds you buy like a share.<span className="max-sm:hidden"> Many track the same thing, so what matters is whether you can sell one easily and how closely it followed its index.</span></p>
      </div>
      <MarketTabs active="etfs" />
      <p className="max-w-3xl text-lg leading-relaxed">{rows.length} ETFs trade on NSE. On a usual day {thin} of them see under ₹{THIN} lakh change hands, so a seller may have to accept a worse price.</p>
      <p className="mt-2 text-sm"><Link href="/funds/find?kind=index-shares&sort=cost" className="inline-flex min-h-10 items-center underline underline-offset-4">Index funds do the same without a demat account. See them by cost</Link></p>
      <div className="mt-4"><EtfTable rows={rows} /></div>
      <p className="mt-2 max-w-3xl t-caption">Closing prices of {dateOf(days.days.at(-1)!)}, from NSE. &ldquo;Traded a day&rdquo; is the middle of the last 20 sessions. &ldquo;Against its index&rdquo; is the fund&apos;s one-year price change less the index&apos;s; a fund that keeps its dividends can come out slightly ahead. Check the fund&apos;s yearly charge and its NAV before you trade.</p>
      <PageFooter page="etfs" />
    </main>
  );
}
