import Link from "next/link";
import { cache, Suspense } from "react";
import { AnnouncementList } from "@/components/AnnouncementList";
import { StockLogo } from "@/components/StockLogo";
import { Panel } from "@/components/ui/Panel";
import { Delta } from "@/components/ui/StockCells";
import { MoveList, SplitBar } from "@/components/ui/Visuals";
import { getAnnouncements, KINDS } from "@/lib/announcements";
import { getAllIndices } from "@/lib/market";
import { getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";
import { pageUser } from "@/lib/auth/user";
import { getQuotes, type Quote } from "@/lib/upstox";
import { PLANS } from "@/lib/constants";
import { WatchlistTable } from "@/components/WatchlistTable";
import { AddStockForm } from "@/components/AddStockForm";
import { PageFooter } from "@/components/PageFooter";
import { BringOver } from "@/components/saved/BringOver";

export const dynamic = "force-dynamic";

export default function WatchlistPage() {
  return (
    <main>
      <div className="page-head flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">Watchlist</h1>
          <Suspense fallback={<p className="mt-1 text-sm t-muted">Loading…</p>}><WatchlistMeta /></Suspense>
        </div>
        <div className="w-full sm:w-80"><Suspense fallback={<div className="h-9 rounded-lg shimmer" />}><AddStockSlot /></Suspense></div>
      </div>
      <Suspense fallback={<div className="mb-4 h-56 rounded-lg shimmer" />}><Summary /></Suspense>
      <Suspense fallback={<div className="h-64 rounded-lg shimmer" />}><WatchlistData /></Suspense>
      <Suspense fallback={null}><Told /></Suspense>
      <PageFooter page="watchlist" />
    </main>
  );
}

const loadCore = cache(async () => {
  const me = await pageUser("/watchlist");
  if (!me) {
    return { items: [], plan: "free" as keyof typeof PLANS, maxItems: PLANS.free.maxWatchlistItems, used: 0 };
  }
  const { supabase, user } = me;
  const [{ data: items }, { data: profile }] = await Promise.all([
    supabase.from("watchlist_items").select("*").order("added_at", { ascending: false }),
    supabase.from("profiles").select("plan").eq("user_id", user.id).single(),
  ]);
  const plan = (profile?.plan ?? "free") as keyof typeof PLANS;
  const maxItems = PLANS[plan].maxWatchlistItems;
  const used = items?.length ?? 0;
  return { items: items ?? [], plan, maxItems, used };
});

async function WatchlistMeta() {
  const { maxItems, used } = await loadCore();
  return (
    <p className="mt-1 text-sm t-mid">
      {Number.isFinite(maxItems) ? `Following ${used} of ${maxItems} companies.` : `Following ${used} ${used === 1 ? "company" : "companies"}.`} Prices refresh every minute while the market is open.
    </p>
  );
}

async function AddStockSlot() {
  const { used, maxItems } = await loadCore();
  return <AddStockForm disabled={used >= maxItems} />;
}

const loadQuotes = cache(async () => {
  const { items } = await loadCore();
  const fetched = items.length ? await getQuotes(items.map((i) => ({ symbol: i.symbol, exchange: i.exchange }))) : [];
  return Object.fromEntries(fetched.map((q) => [`${q.exchange}:${q.symbol}`, q])) as Record<string, Quote>;
});

async function WatchlistData() {
  const [{ items }, quotes, data] = await Promise.all([loadCore(), loadQuotes(), getScanData().catch(() => null)]);
  const more = Object.fromEntries(items.flatMap((i) => { const r = data?.results.rows[i.symbol]; return r ? [[i.symbol, { line: r.sp, m1: r.r1m, y1: r.r1y, pe: r.pe }]] : []; }));
  return <><BringOver have={items.map((i) => i.symbol)} /><WatchlistTable items={items} quotes={quotes} more={more} /></>;
}

/** The list as a whole: how it did today, who moved it, and which companies are on a warning list. */
async function Summary() {
  const [{ items }, quotes, indices, data] = await Promise.all([loadCore(), loadQuotes(), getAllIndices().catch(() => []), getScanData().catch(() => null)]);
  const moved = Object.values(quotes).filter((q) => Number.isFinite(q.changePct));
  if (moved.length < 2) return null;
  const average = moved.reduce((s, q) => s + q.changePct, 0) / moved.length, nifty = indices.find((i) => i.name === "Nifty 50")?.changePct;
  const up = moved.filter((q) => q.changePct > 0).length, down = moved.filter((q) => q.changePct < 0).length;
  const most = [...moved].sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0, 4);
  const warned = items.flatMap((i) => { const on = (data?.results.bySymbol[i.symbol] ?? []).map(findScan).filter((s) => s?.group === "Caution"); return on.length ? [{ symbol: i.symbol, name: data!.results.rows[i.symbol]?.n ?? i.symbol, on: on.map((s) => s!.name) }] : []; }).slice(0, 4);
  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-3">
      <Panel title="Your list today" lead="Every company counted equally">
        <p><Delta value={average} className="text-3xl font-semibold" />{nifty !== undefined && <span className="ml-2 text-sm t-muted">Nifty 50 <Delta value={nifty} /></span>}</p>
        <SplitBar className="mt-5" parts={[{ label: "up", count: up, tone: "bg-accent" }, { label: "down", count: down, tone: "bg-danger" }]} />
      </Panel>
      <Panel title="Moved most today"><MoveList className="-my-1" items={most.map((q) => ({ label: data?.results.rows[q.symbol]?.n ?? q.symbol, symbol: q.symbol, href: `/stock/${encodeURIComponent(q.symbol)}`, move: q.changePct }))} /></Panel>
      <Panel title="Worth a closer look" lead={warned.length ? "On one of our warning lists" : undefined}>
        {warned.length ? (
          <ul className="-my-1 divide-y divide-hairline text-sm">{warned.map((w) => <li key={w.symbol}><Link prefetch={false} href={`/stock/${encodeURIComponent(w.symbol)}#checks`} className="flex items-center gap-3 py-2.5 hover:underline"><StockLogo symbol={w.symbol} size="xs" /><span className="min-w-0"><span className="block truncate font-medium">{w.name}</span><span className="block truncate text-xs t-muted">{w.on.join(", ")}</span></span></Link></li>)}</ul>
        ) : <p className="text-sm t-mid">None of your companies is on a warning list today.</p>}
      </Panel>
    </div>
  );
}

/** What the companies on the list filed in the past two weeks. */
async function Told() {
  const { items } = await loadCore();
  if (!items.length) return null;
  const mine = new Set(items.map((i) => i.symbol)), found = (await getAnnouncements().catch(() => null))?.items.filter((a) => mine.has(a.symbol)) ?? [];
  if (!found.length) return null;
  return (
    <section className="mt-10">
      <h2 className="t-h2">What they told the exchange</h2>
      <p className="mb-3 mt-0.5 text-sm t-muted">The past two weeks, without the routine notices</p>
      <AnnouncementList items={found} kinds={KINDS} covered={[...mine]} />
    </section>
  );
}
