import Link from "next/link";
import { ChangeBars, RangeMark } from "@/components/charts/Compare";
import { Panel } from "@/components/ui/Panel";
import { getFutures } from "@/lib/futures-days";
import { futuresOf } from "@/lib/futures-view";
import { dateOf } from "@/lib/market-view";
import { formatPct } from "@/lib/utils";

const short = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const rupees = (v: number) => `₹${v.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
/** What futures and options traders are doing with this share, in two small pictures. Only for the shares that have them. */
export async function FuturesCard({ symbol }: { symbol: string }) {
  const f = futuresOf(await getFutures(), symbol);
  if (!f) return null;
  return (
    <Panel id="futures" title={`Futures traders: ${f.name.toLowerCase()}`} lead={f.says} note={<>From NSE&apos;s file for {dateOf(f.day)}. For reading the market, not a reason to trade futures or options. <Link href="/futures" className="underline underline-offset-2">Every stock with futures</Link></>}>
      {f.week && <ChangeBars rows={[{ name: "Price, over a week", value: f.week.p }, { name: "Open contracts, over a week", value: f.week.o }]} format={formatPct} />}
      {f.range && (
        <div className="mt-6">
          <p className="mb-2 text-sm font-medium">Where options are piled up, to {short(f.range.end)}</p>
          <RangeMark low={f.range.lo} high={f.range.hi} now={f.range.now} format={rupees} names={["Most puts", "Usual", "Most calls"]} />
          <p aria-hidden className="mt-0.5 flex justify-between text-xs t-muted sm:hidden"><span>Most puts</span><span>Most calls</span></p>
        </div>
      )}
    </Panel>
  );
}
