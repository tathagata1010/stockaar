import Link from "next/link";
import { MarketTabs } from "@/components/market/MarketTabs";
import { RecordTable } from "@/components/market/RecordTable";
import { VolumeTable } from "@/components/market/VolumeTable";
import { PageFooter } from "@/components/PageFooter";
import { dateOf, monthOf } from "@/lib/market-view";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { getVolumeView } from "@/lib/volume-store";
import { KINDS, UNUSUAL } from "@/lib/volume-view";
import { cn } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Unusual Volume and Delivery: Any Day of the Past Year",
  description: "Pick any day and see which NSE stocks traded three times their usual amount, how much of it buyers kept for delivery, and how each has done since. Free, no login.",
  alternates: { canonical: "/volume" },
});

const names = new Map(NSE_SYMBOLS.map((s) => [s.symbol, s.name]));
const SHOWN = 60;

export default async function VolumePage(props: { searchParams: Promise<{ day?: string }> }) {
  const asked = (await props.searchParams).day;
  const { days, events, record } = await getVolumeView();
  const last = days.at(-1)!;
  const day = asked && events[asked] ? asked : last;
  const at = days.indexOf(day);
  const list = events[day];
  // The strip always holds the chosen day, near the middle when it can.
  const start = Math.max(20, Math.min(days.length - SHOWN, day === last ? days.length : at - SHOWN / 2));
  const strip = days.slice(start, start + SHOWN);
  const top = Math.max(1, ...strip.map((d) => events[d].length));
  const kept = list.filter((e) => e.share >= e.usual).length;
  const step = (to: number) => (days[to] && to >= 20 ? `/volume?day=${days[to]}` : null);
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Volume and delivery</h1>
        <p className="mt-1.5 text-sm t-mid">When far more money than usual moves through a stock, somebody knows or wants something.<span className="max-sm:hidden"> Delivery shows how much of it was bought to keep, not to sell again by the evening.</span></p>
      </div>
      <MarketTabs active="volume" />
      <section aria-labelledby="strip" className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="strip" className="t-h2">{dateOf(day)}</h2>
          <p className="text-sm t-mid">{list.length} {list.length === 1 ? "stock" : "stocks"} traded {UNUSUAL} times the usual or more{list.length > 0 && <>; in {kept} of them buyers kept more than usual</>}</p>
        </div>
        <ol className="mt-4 flex h-24 items-end gap-px sm:gap-[3px]" aria-label="Stocks with unusual volume, day by day. Pick a day.">
          {strip.map((d, i) => (
            <li key={d} className="h-full min-w-0 flex-1">
              <Link href={`/volume?day=${d}`} scroll={false} prefetch={false} aria-current={d === day ? "date" : undefined} title={`${dateOf(d)}: ${events[d].length}`} className="group flex h-full items-end">
                <span className="sr-only">{dateOf(d)}: {events[d].length}</span>
                <span aria-hidden className={cn("col-in block w-full rounded-t-[3px]", d === day ? "bg-mark" : "bg-border-strong group-hover:bg-brand")} style={{ ["--i" as string]: i / 4, height: `${Math.max(3, (events[d].length / top) * 100)}%` }} />
              </Link>
            </li>
          ))}
        </ol>
        <div className="mt-2 flex items-center justify-between text-sm t-muted">
          <span>{dateOf(strip[0])}</span><span>{dateOf(strip.at(-1)!)}</span>
        </div>
        <form action="/volume" className="mt-4 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="day">Go to a day</label>
          <input id="day" type="date" name="day" defaultValue={day} min={days[20]} max={last} className="h-9 rounded-full border border-border bg-card px-3 text-sm" />
          <button className="btn-ghost !rounded-full">Show this day</button>
          <span className="ml-auto flex gap-2">
            {step(at - 1) && <Link href={step(at - 1)!} scroll={false} className="btn-ghost !rounded-full">Day before</Link>}
            {step(at + 1) && <Link href={step(at + 1)!} scroll={false} className="btn-ghost !rounded-full">Day after</Link>}
          </span>
        </form>
        {asked && asked !== day && <p role="status" className="mt-3 text-sm t-mid">The market was closed on that day, or it is outside the past year. Showing the latest day.</p>}
      </section>

      <section aria-labelledby="list" className="mt-6">
        <h2 id="list" className="sr-only">Stocks</h2>
        <VolumeTable latest={day === last} rows={list.map((e) => ({ ...e, n: names.get(e.s) ?? e.s, times: round(e.times), traded: Math.round(e.traded), move: round(e.move, 2), keptTimes: round(e.keptTimes), since: e.since === null ? null : round(e.since) }))} />
        <p className="mt-2 max-w-3xl t-caption">Against the average of the 20 sessions before. Stocks that traded under ₹1 crore are left out. Figures from NSE&apos;s daily file; the past is adjusted for splits and bonuses.</p>
      </section>

      {record.any && (
        <section aria-labelledby="next" className="mt-12">
          <h2 id="next" className="t-h2">Does high delivery mean the price will rise?</h2>
          <p className="mb-4 mt-1 max-w-3xl text-sm t-mid">{verdict(record)}</p>
          <RecordTable kind="On the unusual day" share="Beat the market" unit="Cases" any={record.any} anyLabel="Any stock, any day" rows={KINDS.map((k) => ({ id: k.id, label: k.label, record: record.by[k.id] }))} />
          <p className="mt-2 max-w-3xl t-caption">Return over the next 21 sessions less that of the Nifty 500, for every unusual day from {monthOf(record.from)} to {monthOf(record.to)}. One year is a short test. Costs and dividends are left out.</p>
        </section>
      )}
      <PageFooter page="volume" />
    </main>
  );
}

const round = (v: number, digits = 1) => Number(v.toFixed(digits));

function verdict(r: Awaited<ReturnType<typeof getVolumeView>>["record"]): string {
  const any = r.any!.up, kept = r.by["up-kept"]?.up, traded = r.by["up-traded"]?.up;
  if (kept === undefined || traded === undefined) return "Too few cases so far to say.";
  const first = kept - any >= 5 ? `Over the past year, a little. After a rise with more kept than usual, stocks beat the market ${kept}% of the time`
    : kept - any <= -5 ? `Over the past year, the opposite. After a rise with more kept than usual, stocks beat the market only ${kept}% of the time`
    : `Over the past year, no. After a rise with more kept than usual, stocks beat the market ${kept}% of the time`;
  return `${first}, against ${any}% for any stock on any day. When less was kept it was ${traded}%.`;
}
