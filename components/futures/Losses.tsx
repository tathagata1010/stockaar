import { TRADER_LOSSES } from "@/lib/losses";

/** Said beside every view of futures and options. */
export function Losses() {
  return (
    <aside className="card flex items-center gap-4 p-4">
      <span aria-hidden className="grid shrink-0 grid-cols-10 gap-[3px]">{Array.from({ length: 100 }, (_, i) => <i key={i} className={`dot-in block h-[5px] w-[5px] rounded-full ${i < TRADER_LOSSES.share ? "bg-danger" : "bg-accent"}`} style={{ ["--i" as string]: Math.floor(i / 10) }} />)}</span>
      <p className="text-sm"><strong className="font-semibold">{TRADER_LOSSES.share} of 100 individual traders lost money</strong> in futures and options in {TRADER_LOSSES.year}, <a href={TRADER_LOSSES.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">by SEBI&rsquo;s count</a>. This page is for reading the market, not for trading these.</p>
    </aside>
  );
}
