import Link from "next/link";
import { Panel } from "@/components/ui/Panel";
import { QUADRANTS } from "@/lib/index-days";
import { indexHref } from "@/lib/index-links";
import { indicesOf } from "@/lib/index-members";
import { getIndexFile, getStockDays } from "@/lib/market-days";
import { dateOf, rotationView } from "@/lib/market-view";
import { deliveryAt, levelsOf, seriesOf, type Level, type StockDay } from "@/lib/stock-days";
import { getQuote } from "@/lib/upstox";
import { formatINR } from "@/lib/utils";

const WHAT: Record<Level["id"], (l: Level) => string> = {
  high: (l) => `Highest close, on ${dateOf(l.day!)}`,
  low: (l) => `Lowest close, on ${dateOf(l.day!)}`,
  a20: () => "Average of the last 20 days: the short-term mood",
  a50: () => "Average of the last 50 days: the medium-term direction",
  a200: () => "Average of the last 200 days: the long-term direction",
};

/** Price levels people watch, and who is keeping the shares they buy. */
export async function PriceLevels({ symbol, exchange, name }: { symbol: string; exchange: "NSE" | "BSE"; name: string }) {
  const [quote, stocks] = await Promise.all([getQuote(symbol, exchange), getStockDays()]);
  const series = seriesOf(stocks, symbol);
  const levels = levelsOf(series);
  const price = quote?.lastPrice ?? series.at(-1)?.close ?? null;
  if (!levels.length || !price) return <p className="text-sm t-muted">There is not enough price history yet for {name}.</p>;
  const above = levels.filter((l) => l.value <= price), below = levels.filter((l) => l.value > price);
  const long = levels.find((l) => l.id === "a200"), mid = levels.find((l) => l.id === "a50");
  const said = !long || !mid ? null
    : price > long.value && price > mid.value ? "The price is above both its 50-day and 200-day averages, so both trends point up."
    : price > long.value ? "The price has slipped below its 50-day average but is still above its 200-day average: a dip inside a longer rise."
    : price > mid.value ? "The price is back above its 50-day average but still below its 200-day average: a recovery that is not complete."
    : "The price is below both its 50-day and 200-day averages, so both trends point down.";
  return (
    <div className="space-y-4">
      {said && <p className="text-[15px] leading-relaxed">{said}</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card p-4 sm:p-5">
          <h3 className="t-h3">Levels people watch</h3>
          <ul className="mt-2">
            {below.map((l) => <Rung key={l.id} l={l} price={price} />)}
            <li className="my-1 flex items-center justify-between rounded-md bg-mark/15 px-3 py-2 text-sm font-semibold"><span className="flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-full bg-mark" />Price now</span><span className="tabular-nums">{formatINR(price)}</span></li>
            {above.map((l) => <Rung key={l.id} l={l} price={price} />)}
          </ul>
        </div>
        <Kept series={series} />
      </div>
    </div>
  );
}

/** The indices that hold the stock, and how its sector is doing beside the market. */
export async function IndicesHolding({ symbol }: { symbol: string }) {
  const file = await getIndexFile();
  const homes = indicesOf(symbol, file);
  if (!homes.length) return null;
  const spots = rotationView(file).spots;
  const sector = homes.filter((h) => h.group === "Sectors").map((h) => spots.Sectors.find((s) => s.slug === h.slug)).find(Boolean);
  const corner = sector && QUADRANTS.find((q) => q.id === sector.at)!;
  return (
    <Panel title="Indices it belongs to" lead={corner && <>Its sector index, {sector.name}, is {corner.name.toLowerCase()} on the <Link href="/rotation" className="text-fg underline underline-offset-4">rotation map</Link>: {corner.means.toLowerCase()}.</>}>
      <div className="flex flex-wrap gap-1.5">{homes.map((h) => <Link key={h.slug} href={indexHref(h.slug)} prefetch={false} className="pill">{h.name}</Link>)}</div>
    </Panel>
  );
}

const gap = (share: number) => (Math.abs(share) < 0.0005 ? "at the price" : `${Math.abs(share * 100).toFixed(1)}% ${share > 0 ? "above" : "below"}`);
function Rung({ l, price }: { l: Level; price: number }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b border-hairline px-3 py-2 text-sm last:border-0">
      <span className="min-w-0"><span className="block font-medium">{l.name}</span><span className="block t-caption">{WHAT[l.id](l)}</span></span>
      <span className="shrink-0 text-right"><span className="block font-medium tabular-nums">{formatINR(l.value)}</span><span className="t-caption tabular-nums">{gap(l.value / price - 1)}</span></span>
    </li>
  );
}

const crore = (lakh: number) => `₹${(lakh / 100).toLocaleString("en-IN", { maximumFractionDigits: lakh >= 10_000 ? 0 : 1 })} crore`;
const SHOWN = 60;

/** Sixty days of money traded, with the part buyers kept. */
function Kept({ series }: { series: StockDay[] }) {
  const now = deliveryAt(series);
  const days = series.slice(-SHOWN);
  const top = Math.max(...days.map((d) => d.traded ?? 0));
  if (!now || !top) return null;
  const traded = series.at(-1)!.traded!;
  const w = 600 / days.length;
  const words = now.tradedTimes >= 1.5 ? `${now.tradedTimes.toFixed(1)} times the usual` : now.tradedTimes <= 0.67 ? "less than usual" : "about the usual";
  const kept = now.share - now.usualShare;
  return (
    <div className="card flex flex-col p-4 sm:p-5">
      <h3 className="t-h3">Are buyers keeping it?</h3>
      <p className="mt-1 text-sm t-mid">
        On {dateOf(now.day)}, {crore(traded)} changed hands, {words}. Buyers kept {now.share}% of it instead of selling the same day{Math.abs(kept) < 5 ? `, close to the usual ${now.usualShare}%` : `, ${kept > 0 ? "more" : "less"} than the usual ${now.usualShare}%`}.
      </p>
      <svg role="img" aria-label={`Money traded over ${days.length} sessions and the part kept`} viewBox="0 0 600 150" preserveAspectRatio="none" className="mt-4 h-36 w-full flex-1" style={{ ["--tint" as string]: "var(--t-sea)" }}>
        {days.map((d, i) => {
          if (!d.traded) return null;
          const h = (d.traded / top) * 146, k = d.delivery === null ? 0 : (h * d.delivery) / 100;
          return (
            <g key={d.day}>
              <title>{`${dateOf(d.day)}: ${crore(d.traded)} traded${d.delivery === null ? "" : `, ${d.delivery}% kept`}`}</title>
              <rect x={i * w} y={0} width={w} height={150} fill="transparent" />
              <rect x={i * w + w * 0.14} y={150 - h} width={w * 0.72} height={h} className="col-in fill-[rgb(var(--tint)/0.28)]" style={{ ["--i" as string]: i / 3 }} />
              <rect x={i * w + w * 0.14} y={150 - k} width={w * 0.72} height={k} className="col-in fill-[rgb(var(--tint))]" style={{ ["--i" as string]: 4 + i / 3 }} />
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between text-xs t-muted"><span>{dateOf(days[0].day)}</span><span>{dateOf(days.at(-1)!.day)}</span></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs t-mid" style={{ ["--tint" as string]: "var(--t-sea)" }}>
        <span className="flex gap-4"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[rgb(var(--tint))]" />Kept by buyers</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[rgb(var(--tint)/0.28)]" />Bought and sold the same day</span></span>
        <Link href="/volume" className="underline underline-offset-4">Unusual volume today</Link>
      </div>
    </div>
  );
}
