"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Plus, Star } from "lucide-react";
import { Roll } from "@/components/anim/Roll";
import { openSearch } from "@/components/search-open";
import { LineUp } from "@/components/saved/LineUp";
import { Picker } from "@/components/saved/Picker";
import { noteQuarters, useKept } from "@/components/saved/store";
import { takeOff } from "@/components/saved/useFollow";
import { StockLogo } from "@/components/StockLogo";
import { useSession } from "@/components/useSession";
import { loadFacts } from "@/components/you/store";
import { needPulse, usePulse } from "@/lib/live";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { MOST, rowsOf, type Row } from "@/lib/saved";
import type { Facts } from "@/lib/taste";
import { cn, formatINR, formatPct } from "@/lib/utils";

const tone = (v: number | null) => (v === null ? "t-muted" : v > 0 ? "text-accent" : v < 0 ? "text-danger" : "t-muted");
const day = (at: number) => new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const big = (v: number | null) => (v === null ? -1 : Math.abs(v));
const SORTS = {
  today: { label: "Moved most today", by: (a: Row, b: Row) => big(b.today) - big(a.today) },
  since: { label: "Since you saved it", by: (a: Row, b: Row) => (b.since ?? -1e9) - (a.since ?? -1e9) },
  added: { label: "Newest", by: (a: Row, b: Row) => b.at - a.at },
} as const;

/** The watchlist of somebody without an account: kept on this phone, with prices from the file every visitor gets. */
export function SavedList() {
  const kept = useKept(), { email, ready } = useSession(), router = useRouter(), pulse = usePulse();
  const [facts, setFacts] = useState<Facts | null>(null), [sort, setSort] = useState<keyof typeof SORTS>("today"), [picking, setPicking] = useState(false);
  // Someone with an account has their list there.
  useEffect(() => { if (ready && email) router.replace("/watchlist"); }, [ready, email, router]);
  const some = !!kept?.length;
  useEffect(() => { if (some) { void needPulse(); void loadFacts().then(setFacts); } }, [some]);
  useEffect(() => { if (facts && kept) noteQuarters(facts); }, [facts, kept]);
  // The dozen logos stay while somebody is still choosing, and are gone on the next visit.
  useEffect(() => { if (kept && kept.length < 3) setPicking(true); }, [kept]);

  const rows = useMemo(() => rowsOf(kept ?? [], facts, (s) => pulse?.stocks[s], (s) => NSE_SYMBOLS.find((x) => x.symbol === s)?.name), [kept, facts, pulse]);
  if (!kept) return <div className="h-96 rounded-lg shimmer" />;

  const moved = rows.filter((r) => r.today !== null), average = moved.length ? moved.reduce((n, r) => n + r.today!, 0) / moved.length : null;
  const nifty = pulse?.indices["nifty-50"]?.[1] ?? null;
  const shown = [...rows].sort(SORTS[sort].by), up = moved.filter((r) => r.today! > 0).length, down = moved.filter((r) => r.today! < 0).length;

  return (
    <>
      {rows.length > 0 && (
        <section className="card p-4 sm:p-5">
          <p className="text-sm t-muted">Your list today</p>
          <p className="flex flex-wrap items-baseline gap-x-3">
            {average === null ? <span className="h-9 w-24 rounded shimmer" /> : <Roll value={average} text={formatPct(average)} tint className={cn("text-3xl font-semibold tabular-nums", tone(average))} />}
            {average !== null && <span className="text-sm t-mid">{up} up, {down} down</span>}
          </p>
          <div className="mt-4"><LineUp rows={rows} nifty={nifty} /></div>
        </section>
      )}

      {rows.length > 0 && (
        <section className="mt-4">
          {rows.length > 3 && <div role="group" aria-label="Order" className="rail mb-3">{(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => <button key={k} type="button" className="pill" aria-pressed={sort === k} onClick={() => setSort(k)}>{SORTS[k].label}</button>)}</div>}
          <ul className="card divide-y divide-hairline overflow-hidden">
            {shown.map((r) => (
              <li key={r.s} className="flex items-center">
                <Link href={`/stock/${encodeURIComponent(r.s)}`} className="row-tap flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 sm:pl-4">
                  <StockLogo symbol={r.s} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.n}</span>
                    <span className="block truncate text-xs t-muted">
                      {r.news ? <><span aria-hidden className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-mark align-middle" /><span className="text-fg">{r.news === "results" ? "New results" : "New earnings call"}</span></>
                        : r.since !== null ? <><span className={cn("tabular-nums", tone(r.since))}>{formatPct(r.since)}</span> since {day(r.at)}</> : r.sector ?? r.s}
                    </span>
                  </span>
                  <span className="shrink-0 text-right leading-tight">
                    {r.price === null ? <span className="t-muted">—</span> : <Roll value={r.price} text={formatINR(r.price)} tint className="block font-medium tabular-nums" />}
                    {r.today !== null && <Roll value={r.today} text={formatPct(r.today)} className={cn("mt-0.5 block text-sm tabular-nums", tone(r.today))} />}
                  </span>
                </Link>
                <button type="button" onClick={() => takeOff(r.s)} aria-label={`Take ${r.n} off your list`} className="grid h-11 w-11 shrink-0 place-items-center"><Star className="h-5 w-5 fill-current text-mark" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {picking && kept.length < MOST ? (
        <section className={rows.length ? "mt-6" : undefined}>
          <h2 className="t-h2">{rows.length > 2 ? "Any others?" : rows.length ? "Add a few more" : "Tap the ones you know"}</h2>
          <p className="mb-3 mt-0.5 text-sm t-mid">{rows.length > 2 ? "Tap one again to take it off." : rows.length ? "With three or more, you see at a glance who moved." : "Their prices and news then wait for you here."}</p>
          <Picker kept={kept} onSearch={openSearch} />
        </section>
      ) : kept.length < MOST && <button type="button" onClick={openSearch} className="btn-ghost mt-3 !min-h-12 w-full"><Plus className="h-4 w-4" />Add a company</button>}

      {ready && !email && (
        <section className="card mt-6 p-4 sm:flex sm:items-center sm:gap-6 sm:p-5">
          <div className="min-w-0 flex-1">
            <h2 className="t-h3">{rows.length ? "Keep this list if you change phones" : "Already have an account?"}</h2>
            <p className="mt-1 text-sm t-mid">{rows.length ? "It is only on this phone now. A free account keeps it on all of them, and sends you a short morning email about it." : "Log in to see the list you made there."}</p>
          </div>
          <div className="mt-4 flex gap-2 sm:mt-0">
            {rows.length > 0 && <Link href="/auth/signup?next=/watchlist" className="btn-brand !min-h-11 flex-1">Sign up free</Link>}
            <Link href="/auth/login?next=/watchlist" className="btn-ghost !min-h-11 flex-1">Log in</Link>
          </div>
        </section>
      )}
    </>
  );
}
