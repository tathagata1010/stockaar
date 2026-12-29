import { BasketPlay } from "@/components/basket/BasketPlay";
import { BasketTool } from "@/components/basket/BasketTool";
import { PageFooter } from "@/components/PageFooter";
import { ShareLink } from "@/components/ShareLink";
import { Panel } from "@/components/ui/Panel";
import { basketOf, basketSays, MOST } from "@/lib/basket";
import { getIndexFile, getStockDays } from "@/lib/market-days";
import { dateOf } from "@/lib/market-view";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Build Your Own Stock Basket and Test It Against the Nifty 50",
  description: "Put equal money in up to ten Indian companies and watch a year play out beside the Nifty 50. Share the basket with a link. Free, no login.",
  alternates: { canonical: "/tools/basket" },
});

export default async function BasketPage(props: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await props.searchParams, [stocks, index, scans] = await Promise.all([getStockDays(), getIndexFile(), getScanData()]);
  const rows = Object.values(scans?.results.rows ?? {}).filter((r) => r.mc).sort((a, b) => b.mc! - a.mc!), five = (test: (sec: string) => boolean) => rows.filter((r) => test(r.sec)).slice(0, 5).map((r) => r.s);
  const sectors = [...new Set(rows.slice(0, 120).map((r) => r.sec))].map((sec) => ({ name: `${sec}: five largest`, s: five((x) => x === sec) })).filter((b) => b.s.length === 5).slice(0, 6);
  const ready = [{ name: "The five largest", s: five(() => true) }, ...sectors].filter((b) => b.s.length === 5);
  const asked = [...new Set((typeof s === "string" ? s : "").toUpperCase().split(",").filter((x) => Object.hasOwn(SYMBOL_META_BY_SYMBOL, x)))].slice(0, MOST), picked = asked.length ? asked : ready[0]?.s ?? ["RELIANCE", "TCS", "HDFCBANK", "ITC", "TITAN"];
  const basket = basketOf(stocks, index, picked);
  return (
    <main>
      <div className="page-head flex items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">Build a basket</h1>
          <p className="mt-1 text-sm t-mid">Choose up to ten companies and watch a year of them play out beside the Nifty 50.</p>
        </div>
        <ShareLink title={`A basket of ${picked.length} Indian companies against the Nifty 50`} />
      </div>
      <BasketTool picked={picked.map((x) => ({ s: x, n: SYMBOL_META_BY_SYMBOL[x]?.name ?? x }))} ready={ready}>
        {!basket.rows.length ? <Panel title="Nothing to show yet"><p className="text-sm t-mid">None of these companies has a price from a year ago that can be compared. Add another.</p></Panel> : (
          <Panel title={basketSays(basket)} note={`Closing prices from ${dateOf(basket.weeks[0])} to ${dateOf(basket.weeks.at(-1)!)}, adjusted for splits and bonuses. Leaves out dividends, brokerage and tax. Companies picked today are ones we already know did well or badly, so a past result says little about the next year.`}>
            <BasketPlay key={picked.join()} basket={basket} />
            {basket.left.length > 0 && <p className="mt-3 text-sm t-mid">Left out: {basket.left.map((l) => l.n).join(", ")}. {basket.left.length === 1 ? "It was" : "They were"} listed, or split off a business, during the year.</p>}
          </Panel>
        )}
      </BasketTool>
      <PageFooter page="basket" />
    </main>
  );
}
