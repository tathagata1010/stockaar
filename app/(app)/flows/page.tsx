import { HistoryBars } from "@/components/futures/HistoryBars";
import { Losses } from "@/components/futures/Losses";
import { MoneyDots } from "@/components/futures/MoneyDots";
import { TugOfWar } from "@/components/futures/TugOfWar";
import { MarketTabs } from "@/components/market/MarketTabs";
import { RecordTable } from "@/components/market/RecordTable";
import { PageFooter } from "@/components/PageFooter";
import { Panel } from "@/components/ui/Panel";
import { getFutures } from "@/lib/futures-days";
import { betsSay, betsView } from "@/lib/futures-view";
import { getIndexFile } from "@/lib/market-days";
import { dateOf, monthOf } from "@/lib/market-view";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "FII and DII Activity Today: Who Is Buying Indian Stocks",
  description: "What foreign and Indian funds bought and sold today, and which way foreign funds and everyone else are betting on the Nifty, day by day over a year. From NSE data. Free, no login.",
  alternates: { canonical: "/flows" },
});

export default async function FlowsPage() {
  const [file, index] = await Promise.all([getFutures(), getIndexFile()]);
  const v = betsView(file, index), money = file.funds.at(-1), band = v.record.find((r) => r.now), gap = band?.then && v.any ? band.then.up - v.any.up : null;
  const net = money && { fii: money.fii[0] - money.fii[1], dii: money.dii[0] - money.dii[1] };
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Who is buying</h1>
        <p className="mt-1.5 text-sm t-mid">What the largest investors did with their money, and which way each side is betting.</p>
      </div>
      <MarketTabs active="flows" />
      <p className="mb-5 max-w-3xl text-lg leading-relaxed">{betsSay(v.now, v.others)}</p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title="Tug of war" lead="Out of every 100 bets each side holds on the index" note="Index futures open at each close, by who holds them, from NSE. Funds also use these bets to protect shares they own, so a bet on a fall is not always a gloomy view. Everyone else means individuals and companies trading through a broker.">
          <TugOfWar tug={v.tug} />
        </Panel>
        <div className="grid content-start gap-4">
          {money && net && (
            <Panel title={`Shares bought and sold on ${new Date(money.day).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" })}`} lead={`${Math.sign(net.fii) === Math.sign(net.dii) ? `Both ${net.fii > 0 ? "bought more than they sold" : "sold more than they bought"}` : net.fii > 0 ? "Foreign funds bought, Indian funds sold" : "Foreign funds sold, Indian funds bought"}. Each dot is ₹100 crore`} note="Early figures from NSE, in ₹ crore. Funds report the final ones later.">
              <MoneyDots day={money} />
            </Panel>
          )}
          {file.funds.length >= 5 && <Panel title="Day by day" lead="Bought less sold, in ₹ crore"><HistoryBars days={file.funds.slice(-20)} /></Panel>}
          <Losses />
        </div>
      </div>
      {v.any && (
        <Panel className="mt-4" title={gap === null ? "Were foreign funds right?" : Math.abs(gap) < 5 ? "Have their bets been a useful guide? Not at this level" : `After weeks like this the Nifty did ${gap > 0 ? "better" : "worse"} than usual`} lead={band?.then ? `They stand at ${v.now} on a rise, higher than in ${v.lower} of every 100 weeks since ${monthOf(v.from)}. After weeks like this the Nifty was higher three months later ${band.then.up}% of the time. After any week at all, it was ${v.any.up}%.` : `They stand at ${v.now} on a rise now. This is what the Nifty did in the three months after each kind of week.`} note={`Every week from ${monthOf(v.from)}, where three months have passed since. Nearby weeks overlap, so this is fewer separate cases than it looks. The past does not tell you which comes next.`}>
          <RecordTable kind="Of 100 bets" share="Nifty rose" unit="Weeks" any={v.any} rows={v.record.map((r) => ({ id: r.id, label: r.name, record: r.then, now: r.now }))} />
        </Panel>
      )}
      <p className="mt-3 t-caption">Bets as of {dateOf(v.day)}.</p>
      <PageFooter page="flows" />
    </main>
  );
}
