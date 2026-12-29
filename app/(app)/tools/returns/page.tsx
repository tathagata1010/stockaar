import { PageFooter } from "@/components/PageFooter";
import { ReturnsTool } from "@/components/tools/ReturnsTool";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { preview } from "@/lib/seo";

export const metadata = preview({
  title: "Stock Returns Calculator: Lumpsum or SIP in Any NSE Stock",
  description: "See what a one-time investment or monthly SIP in any NSE stock would be worth today, next to the Nifty 50, and the worst fall along the way.",
  alternates: { canonical: "/tools/returns" },
});

type Props = { searchParams: Promise<{ s?: string }> };

export default async function ReturnsPage({ searchParams }: Props) {
  const { s } = await searchParams;
  const asked = (s ?? "").toUpperCase().split(",").filter((x) => Object.hasOwn(SYMBOL_META_BY_SYMBOL, x));
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Returns time machine</h1>
        <p className="mt-1 text-sm t-mid">
          See what an investment in any stock would be worth now, next to the same money in the Nifty 50<span className="max-sm:hidden">, and how far it fell on the way</span>.
        </p>
      </div>
      <ReturnsTool initial={asked.length ? [...new Set(asked)] : ["TCS", "ITC"]} />
      <p className="mt-4 max-w-3xl t-caption">
        Uses weekly closing prices adjusted for splits and bonuses. Leaves out dividends, brokerage and tax. A monthly investment buys on the first price of each month. Past returns do not predict future ones.
      </p>
      <PageFooter page="returns" />
    </main>
  );
}
