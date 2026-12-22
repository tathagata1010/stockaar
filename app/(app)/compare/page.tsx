import Link from "next/link";
import { ComparePicker } from "@/components/ComparePicker";
import { PageFooter } from "@/components/PageFooter";
import { POPULAR_COMPARISONS, compareHref } from "@/lib/compare";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";

export const metadata = {
  title: "Compare Two NSE Stocks Side by Side",
  description:
    "Compare any two NSE stocks on price, P/E, P/B, ROE, debt, growth, dividend yield and market cap. Free, no login.",
  alternates: { canonical: "/compare" },
};

export default function ComparePage() {
  return (
    <main className="space-y-8">
      <div>
        <h1 className="t-hero">Compare two stocks</h1>
        <p className="mt-2 max-w-2xl text-sm t-mid">
          Pick any two NSE stocks to see their valuation, growth, profitability and price side by side.
        </p>
      </div>
      <ComparePicker />
      <section>
        <h2 className="t-h2">Popular comparisons</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_COMPARISONS.map(([a, b]) => (
            <li key={a + b}>
              <Link prefetch={false} href={compareHref(a, b)} className="surface block p-4 text-sm font-medium hover:text-brand">
                {SYMBOL_META_BY_SYMBOL[a].name} vs {SYMBOL_META_BY_SYMBOL[b].name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PageFooter kind="market" page="compare" />
    </main>
  );
}
