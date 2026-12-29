import { MoreRows } from "@/components/ui/More";
import { Tabbed } from "@/components/ui/Tabbed";
import Link from "next/link";
import { HistoryChart } from "@/components/charts/HistoryChart";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PlaceBar } from "@/components/market/PlaceBar";
import { RecordTable } from "@/components/market/RecordTable";
import { PageFooter } from "@/components/PageFooter";
import { PE_FROM, priceBand, PRICE_WORDS, type PriceBand, type Valuation } from "@/lib/index-days";
import { indexHref } from "@/lib/index-links";
import { getIndexFile } from "@/lib/market-days";
import { dateOf, monthOf, valuationView } from "@/lib/market-view";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Is the Nifty Expensive? P/E of Every NSE Index Against Its Past",
  description: "Nifty 50, midcap, smallcap and sector P/E today against their own history, in one look, with what happened in the year after low, usual and high prices. Free, no login.",
  alternates: { canonical: "/valuation" },
});

const BANDS: PriceBand[] = ["low", "usual", "high"];

export default async function ValuationPage() {
  const file = await getIndexFile();
  const { broad, sectors, record } = valuationView(file);
  const nifty = broad.find((v) => v.slug === "nifty-50");
  const small = broad.find((v) => v.slug === "nifty-smallcap-250");
  const pe = file.rows["nifty-50"]?.pe ?? [];
  const points = file.weeks.flatMap((w, i) => (w >= PE_FROM && pe[i] ? [{ t: Date.parse(w), pe: pe[i]! }] : []));
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Is the market expensive?</h1>
        <p className="mt-1.5 text-sm t-mid">P/E is what you pay for each rupee of yearly profit.<span className="max-sm:hidden"> On its own it says little, so here each index is set against its own past.</span></p>
      </div>
      <MarketTabs active="valuation" />
      {nifty && (
        <p className="max-w-3xl text-lg leading-relaxed">
          You pay ₹{nifty.pe.toFixed(1)} for ₹1 of Nifty 50 profit. It was cheaper than this on {nifty.place}% of weeks since {monthOf(PE_FROM)}, so it is {PRICE_WORDS[priceBand(nifty.place)].toLowerCase()}.
          {small && priceBand(small.place) !== priceBand(nifty.place) && <> Small companies are {PRICE_WORDS[priceBand(small.place)].toLowerCase()}, at ₹{small.pe.toFixed(1)}.</>}
        </p>
      )}
      <section aria-labelledby="broad" className="mt-6">
        <h2 id="broad" className="sr-only">Broad indices</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {broad.map((v) => <li key={v.slug}><ValueCard v={v} /></li>)}
          <li className="card p-4 sm:col-span-2 lg:col-span-1"><h3 className="t-h3">Nifty 50 P/E, week by week</h3>{nifty && <p className="mb-3 mt-0.5 text-sm t-mid">₹{nifty.pe.toFixed(1)} now, against a usual ₹{nifty.mid.toFixed(1)}</p>}<HistoryChart filled middle={nifty?.mid} points={points} series={[{ key: "pe", label: "P/E", tone: "brand" }]} /></li>
        </ul>
      </section>

      <div className="mt-8">
        <Tabbed label="Look closer" items={[
          { id: "sectors", label: "Sectors against their own past", count: sectors.length, content: (
            <>
              <p className="max-w-3xl text-sm t-mid">Do not compare the P/E of one sector with another: banks are nearly always priced lower than consumer companies. Compare each with its own usual.</p>
        <div className="mt-3 card overflow-x-auto">
          <table className="data-table">
            <thead><tr><th scope="col">Sector</th><th scope="col">P/E now</th><th scope="col">Its usual</th><th scope="col" className="!text-left">Lowest to highest since {PE_FROM.slice(0, 4)}</th><th scope="col">Weeks it was cheaper</th><th scope="col">P/B</th><th scope="col">Dividend yield</th></tr></thead>
            <MoreRows first={12} span={7}>
              {sectors.map((v) => (
                <tr key={v.slug}>
                  <td><Link href={indexHref(v.slug)} className="font-medium underline-offset-4 hover:underline">{v.name}</Link></td>
                  <td>{v.pe.toFixed(1)}</td><td className="t-mid">{v.mid.toFixed(1)}</td>
                  <td className="!text-left"><PlaceBar v={v} /></td>
                  <td>{v.place}%</td><td>{v.pb?.toFixed(1) ?? "—"}</td><td>{v.dy ? `${v.dy.toFixed(1)}%` : "—"}</td>
                </tr>
              ))}
            </MoreRows>
          </table>
        </div>
        <p className="mt-2 t-caption">Figures from NSE, up to {dateOf(file.days.at(-1)!)}. They start in {monthOf(PE_FROM)}, when NSE began counting the profits of group companies; older ones cannot be compared. Indices with under two years of figures are left out.</p>
            </>
          ) },
          ...(record.any ? [{ id: "next", label: "Did paying less lead to more?", content: (
            <>
              <p className="mb-4 max-w-3xl text-sm t-mid">What the five broad indices above returned in the year after being priced low, usual or high for themselves.</p>
          <RecordTable kind="Price at the time" share="Rose in a year" unit="Weeks" any={record.any} rows={BANDS.map((b) => ({ id: b, label: PRICE_WORDS[b], record: record.by[b], now: nifty ? priceBand(nifty.place) === b : false }))} />
          <p className="mt-2 max-w-3xl t-caption">Weeks from {monthOf(record.from)} to {monthOf(record.to)}, each judged only against the weeks before it. This is a short stretch, mostly of rising prices, and the weeks overlap heavily. Read it as a few separate cases, not hundreds.</p>
            </>
          ) }] : []),
        ]} />
      </div>
      <PageFooter page="valuation" />
    </main>
  );
}

function ValueCard({ v }: { v: Valuation }) {
  return (
    <Link href={indexHref(v.slug)} className="card block h-full p-4">
      <span className="flex items-baseline justify-between gap-3"><span className="t-h3">{v.name}</span><span className="text-xl font-semibold tabular-nums">{v.pe.toFixed(1)}</span></span>
      <span className="mt-0.5 block text-sm t-mid">{PRICE_WORDS[priceBand(v.place)]}</span>
      <PlaceBar v={v} wide className="mt-5" />
      <span className="mt-4 block text-sm t-muted">Cheaper on {v.place}% of the past {v.weeks} weeks</span>
    </Link>
  );
}
