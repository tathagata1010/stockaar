import { ChangeBars } from "@/components/charts/Compare";
import { MarketTabs } from "@/components/market/MarketTabs";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { Panel } from "@/components/ui/Panel";
import { WorldClock } from "@/components/world/WorldClock";
import { getWorld } from "@/lib/world";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "World Stock Markets Today in Indian Time: Who Is Open, Up or Down",
  description: "Thirteen share markets on India's clock: which are open now, how each did in its last session, and where the Nifty stands among them over a year. Free, no login.",
  alternates: { canonical: "/world" },
});

const ordinal = (n: number) => `${n}${n > 3 && n < 21 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
export default async function WorldPage() {
  const world = await getWorld(), rows = world?.rows ?? [], rose = rows.filter((r) => r.d > 0).length, open = rows.filter((r) => r.open).length;
  const year = rows.flatMap((r) => (r.y === null ? [] : [{ id: r.id, name: r.place, value: r.y }])).sort((a, b) => b.value - a.value), india = year.findIndex((r) => r.id === "india");
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">World markets</h1>
        <p className="mt-1.5 text-sm t-mid">Trading starts in Sydney while India sleeps and ends in New York after midnight.</p>
      </div>
      <MarketTabs active="world" />
      {!world ? <Preparing what="world prices" /> : (
        <>
          <p className="mb-5 max-w-3xl text-lg leading-relaxed">{rose} of {rows.length} markets rose in their last session. {open ? `${rows.filter((r) => r.open).slice(0, 3).map((r) => r.place).join(", ").replace(/, ([^,]*)$/, " and $1")}${open > 3 ? ` and ${open - 3} more` : ""} ${open === 1 ? "is" : "are"} open now.` : "None is open right now."}</p>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Panel title="The day going round the world" lead="Trading hours on India's clock, and the change in each market's last session" note="Usual hours, without lunch breaks. Prices are from Yahoo Finance, about 15 minutes late.">
              <WorldClock rows={rows} />
            </Panel>
            {year.length > 5 && india >= 0 && (
              <Panel title={`India is ${ordinal(india + 1)} of ${year.length} over a year`} lead="Change in each country's main index over the past year" note="Each in its own currency, without dividends. A foreign investor also gains or loses on the rupee.">
                <ChangeBars rows={year} format={(v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))}%`} />
              </Panel>
            )}
          </div>
        </>
      )}
      <PageFooter page="world" />
    </main>
  );
}
