"use client";

import { useMemo, useState } from "react";
import { DeskRows } from "@/components/desk/DeskRows";
import { Panel } from "@/components/ui/Panel";
import { usePulse } from "@/lib/live";
import type { Facts } from "@/lib/taste";
import { sinceOf } from "@/lib/you-made";
import type { You } from "@/lib/you";
import { formatPct } from "@/lib/utils";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const NEWS = { results: "New results", call: "New call" };

/** Every company they opened, against its price on the day they first looked. */
export function SinceYouLooked({ you, f }: { you: You; f: Facts }) {
  const pulse = usePulse(), [limit, setLimit] = useState(8), r = useMemo(() => sinceOf(f, you, (s) => pulse?.stocks[s]?.[0], Date.now()), [f, you, pulse]);
  const moved = r.rows.filter((x) => x.move !== null).length, fresh = r.rows.filter((x) => x.news).length, top = Math.max(Math.abs(r.typical ?? 0), Math.abs(r.nifty ?? 0), 0.5);
  if (!r.rows.length) return <p className="card p-6 text-sm t-mid">Open a company and its price that day is kept here, so you can see how it went.</p>;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Panel title={moved ? `${r.up} of ${moved} ${r.up === 1 ? "is" : "are"} up since you first looked` : "Your first prices are in"} lead={moved ? "The one in the middle, beside the Nifty over the same days." : "Come back tomorrow to see how each one has moved since today."}>
        {moved > 0 && r.typical !== null && (
          <div className="space-y-3">
            {[{ n: "Yours", v: r.typical }, ...(r.nifty === null ? [] : [{ n: "Nifty 50", v: r.nifty }])].map(({ n, v }) => (
              <div key={n} className="grid grid-cols-[4.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
                <span className="t-mid">{n}</span>
                <span aria-hidden className="relative h-3"><span className="absolute inset-y-[-3px] left-1/2 w-px bg-border-strong" /><span className={`bar-in absolute inset-y-0 ${v >= 0 ? "left-1/2 rounded-r-[4px] bg-accent" : "from-right right-1/2 rounded-l-[4px] bg-danger"}`} style={{ width: `${Math.max(1, (Math.abs(v) / top) * 48)}%` }} /></span>
                <span className={`text-right font-semibold tabular-nums ${v >= 0 ? "text-accent" : "text-danger"}`}>{formatPct(v)}</span>
              </div>
            ))}
          </div>
        )}
        {fresh > 0 && <p className="mt-4 text-sm"><span className="font-semibold">{fresh} {fresh === 1 ? "has" : "have"} something new</span> <span className="t-mid">since you last opened {fresh === 1 ? "it" : "them"}. Look for the marks.</span></p>}
        <p className="mt-4 t-caption">Splits and bonuses are allowed for. Dividends are not counted.</p>
      </Panel>
      <section className="card p-4 sm:p-5">
        <DeskRows rows={r.rows.slice(0, limit).map((x) => ({ symbol: x.s, label: f.n[x.i], note: `First opened ${day(x.from)}${x.opens > 1 ? `, ${x.opens} visits` : ""}`, href: `/stock/${encodeURIComponent(x.s)}${x.news === "results" ? "#financials" : x.news === "call" ? "#outlook" : ""}`, since: x.news ? NEWS[x.news] : undefined, move: x.move ?? undefined, value: x.move === null ? "Today" : undefined }))} />
        {r.rows.length > limit && <button type="button" onClick={() => setLimit((n) => n + 12)} className="btn-ghost mt-3 !min-h-11">Show more</button>}
      </section>
    </div>
  );
}
