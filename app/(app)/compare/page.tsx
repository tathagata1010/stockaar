import Link from "next/link";
import { ComparePicker } from "@/components/ComparePicker";
import { PageFooter } from "@/components/PageFooter";
import { Faces } from "@/components/ui/Visuals";
import { POPULAR_COMPARISONS, compareHref } from "@/lib/compare";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { preview } from "@/lib/seo";

export const metadata = preview({
  title: "Compare NSE Stocks Side by Side",
  description:
    "Compare two to eight NSE stocks on price, P/E, growth, return on capital, debt, accounts and market cap. Free, no login.",
  alternates: { canonical: "/compare" },
});

export default function ComparePage() {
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
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_COMPARISONS.map(([a, b]) => (
            <li key={a + b}>
              <Link prefetch={false} href={compareHref(a, b)} className="card flex h-full items-center gap-3 p-4 text-sm font-medium">
                <Faces symbols={[a, b]} />
                <span>{SYMBOL_META_BY_SYMBOL[a].name} <span className="font-normal t-muted">and</span> {SYMBOL_META_BY_SYMBOL[b].name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <PageFooter page="compare" />
    </main>
  );
}
