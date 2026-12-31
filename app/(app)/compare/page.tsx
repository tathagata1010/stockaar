import Link from "next/link";
import { ComparePicker } from "@/components/ComparePicker";
import { PageFooter } from "@/components/PageFooter";
import { HundredBars } from "@/components/ui/HundredBars";
import { POPULAR_COMPARISONS, compareHref } from "@/lib/compare";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Compare NSE Stocks Side by Side",
  description:
    "Compare two to eight NSE stocks on price, P/E, growth, return on capital, debt, accounts and market cap. Free, no login.",
  alternates: { canonical: "/compare" },
});

export default async function ComparePage() {
  const rows = (await getScanData().catch(() => null))?.results.rows, now = (s: string) => { const r = rows?.[s]?.r1y; return r === null || r === undefined ? null : 100 + r; };
  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">Compare companies</h1>
        <p className="mt-2 max-w-2xl text-sm t-mid">
          Pick two to eight companies. The strongest figure on every line is marked, and the differences are put into words.
        </p>
      </div>
      <ComparePicker />
      <section>
        <h2 className="t-h2">Popular comparisons</h2>
        <p className="mt-0.5 text-sm t-mid">What ₹100 put in each a year ago is worth now, without dividends.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_COMPARISONS.map(([a, b]) => (
            <li key={a + b}>
              <Link prefetch={false} href={compareHref(a, b)} className="card card-link block h-full p-4">
                <HundredBars rows={[a, b].map((s) => ({ name: SYMBOL_META_BY_SYMBOL[s].name, symbol: s, now: now(s) }))} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PageFooter page="compare" />
    </main>
  );
}
