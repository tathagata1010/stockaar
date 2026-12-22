import { RecentStocks } from "@/components/stock/SinceLastVisit";
import Link from "next/link";
import { Suspense } from "react";
import { Activity, BellRing, Bot, ChevronRight, GitCompareArrows, HeartPulse, LineChart, MessagesSquare, Receipt, ShieldAlert, TrendingUp } from "lucide-react";
import { MarketStrip } from "@/components/home/MarketStrip";
import { ExploreProgress } from "@/components/ExploreProgress";
import { StockLogo } from "@/components/StockLogo";
import { Footer } from "@/components/Footer";
import { NewsletterForm } from "@/components/NewsletterForm";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { AskScan } from "@/components/scans/AskScan";
import { TrackRecord } from "@/components/scans/TrackRecord";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { SCANS, findScan } from "@/lib/scans";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

const SHOWN = ["fresh-52-week-highs", "volume-surge", "fast-growers", "quality-low-debt", "quality-on-a-dip", "heavy-debt"];

const JOBS = [
  { q: "What is moving, and why?", a: "Scans sort the market into short lists, and the map shows the whole of it at once.", href: "/scans", link: "Open scans", icon: Activity },
  { q: "Is this company healthy?", a: "Eight quick checks on each stock turn its reported figures into plain answers.", href: "/stock/TCS", link: "See TCS", icon: HeartPulse },
  { q: "What if I had invested?", a: "Replay a one-time investment or monthly SIP, next to the Nifty and with the worst fall.", href: "/tools/returns", link: "Try the time machine", icon: LineChart },
  { q: "Am I taking too much risk?", a: "Portfolio Doctor looks for heavy concentration and weak spots in what you hold.", href: "/tools/doctor", link: "Check a portfolio", icon: ShieldAlert },
  { q: "Which of these two?", a: "Put any two companies side by side on price, profit, debt and growth.", href: "/compare", link: "Compare stocks", icon: GitCompareArrows },
  { q: "What did management say?", a: "Every latest earnings call in three lines, with targets raised or cut, and the exact words behind each line.", href: "/concalls", link: "Read the calls", icon: MessagesSquare },
  { q: "Did companies really grow?", a: "The results tracker sets every company's latest quarter beside the same quarter last year.", href: "/results", link: "See results", icon: TrendingUp },
  { q: "Is the whole market rising?", a: "Market health shows how many stocks are behind the index, over the past year.", href: "/market", link: "Check market health", icon: BellRing },
  { q: "Can my AI assistant use this?", a: "Connect Stockaar to Claude or ChatGPT, so it looks things up instead of guessing.", href: "/connect", link: "Connect it", icon: Bot },
  { q: "What will I owe in tax?", a: "Work out short and long-term capital gains tax before you sell.", href: "/tools/capital-gains-tax-calculator", link: "Calculate tax", icon: Receipt },
];

const FAQS = [
  { q: "Is it free?", a: "Yes. Every feature is free right now. Paid plans have not launched, and you do not need a card to sign up." },
  { q: "Where do the numbers come from?", a: "Prices and company figures come from Yahoo Finance and NSE. Prices can be about 15 minutes late, so do not use them to time a trade." },
  { q: "Do you tell me what to buy?", a: "No. Scans and scores describe what prices and reports show. Stockaar is not registered with SEBI as a Research Analyst or Investment Adviser, and nothing here is investment advice." },
  { q: "Do I need an account?", a: "Not for research. Sign up for a watchlist, email alerts and AI summaries. You can export or delete your data at any time." },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <section className="grid grid-cols-1 gap-x-16 gap-y-10 py-12 lg:grid-cols-[1fr_1.1fr] lg:py-20">
          <div>
            <h1 className="t-display">Stock research that shows its working</h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed t-mid">
              Scans, checks and charts for {NSE_SYMBOLS.length} NSE companies. Every rule is written out, and you can see what happened after each price scan. Free, with no login to start.
            </p>
            <div className="mt-7 max-w-xl"><AskScan /></div>
            <p className="mt-5 text-sm t-muted">
              Or look at one company: <Example s="TCS" />, <Example s="ITC" />, <Example s="HDFCBANK" />
            </p>
            <RecentStocks className="mt-6" />
          </div>
          <Suspense fallback={<div className="h-96 rounded-lg shimmer" />}><LiveScans /></Suspense>
        </section>

        <Suspense fallback={<div className="h-28 border-y border-border" />}><MarketStrip /></Suspense>

        <section className="border-t border-border py-14">
          <h2 className="t-hero">Most lists of hot stocks never tell you this</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed t-mid">We replay each price scan on the past year and show what happened next, beside what any stock did. Often the list was no better. You should know that before you use it.</p>
          <div className="mt-6"><Suspense fallback={<div className="h-64 rounded-lg shimmer" />}><Proof /></Suspense></div>
        </section>

        <section className="border-t border-border py-14">
          <h2 className="t-hero">Start with a question</h2>
          <div className="mt-6 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {JOBS.map((j) => (
              <div key={j.q} className="border-t border-hairline py-5">
                <span aria-hidden className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-bg-2"><j.icon className="h-[18px] w-[18px]" /></span>
                <h3 className="t-h3">{j.q}</h3>
                <p className="mt-1 text-sm leading-relaxed t-mid">{j.a}</p>
                <Link href={j.href} className="mt-2 inline-flex items-center text-sm font-medium underline-offset-4 hover:underline">
                  {j.link}<ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>
          <ExploreProgress suggest={["scans", "stock", "concalls", "screener"]} />
        </section>

        <section className="grid grid-cols-1 gap-x-16 gap-y-10 border-t border-border py-14 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="t-hero">A short market email, weekday mornings</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed t-mid">What moved, what is due today and one thing to read. Unsubscribe with one click.</p>
            <div className="max-w-md [&>form]:mx-0 [&>div]:mx-0"><NewsletterForm /></div>
          </div>
          <div>
            <h2 className="t-hero">Questions</h2>
            <div className="mt-4 border-t border-border">
              {FAQS.map((f) => (
                <details key={f.q} className="group border-b border-hairline">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] font-medium">
                    {f.q}<ChevronRight className="h-4 w-4 shrink-0 t-muted group-open:rotate-90" />
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed t-mid">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function Example({ s }: { s: string }) {
  return <Link href={`/stock/${s}`} className="text-fg underline underline-offset-4">{s}</Link>;
}

const PROOF = ["fresh-52-week-highs", "volume-surge"];

async function Proof() {
  const data = await getScanData();
  const ready = data && PROOF.filter((id) => data.snap.record.scans[id]);
  if (!data || !ready?.length) return <p className="text-sm t-muted">The track record appears once market data has loaded.</p>;
  return (
    <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
      {ready.map((id) => (
        <div key={id}>
          <h3 className="mb-2 t-h3"><Link href={`/scans/${id}`} className="underline-offset-4 hover:underline">{findScan(id)!.name}</Link></h3>
          <TrackRecord id={id} record={data.snap.record} priceRule />
        </div>
      ))}
    </div>
  );
}

async function LiveScans() {
  const data = await getScanData();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="t-h2">What the scans found</h2>
        <Link href="/scans" className="text-sm t-mid underline-offset-4 hover:underline">All {SCANS.length} scans</Link>
      </div>
      <ul className="mt-3 border-t border-border">
        {SHOWN.map((id) => {
          const scan = findScan(id)!;
          const rows = data?.results.rows ?? {};
          const hits = [...(data?.results.byScan[id] ?? [])].sort((a, b) => (rows[b].mc ?? 0) - (rows[a].mc ?? 0));
          return (
            <li key={id} className="border-b border-hairline">
              <Link href={`/scans/${id}`} className="flex items-center gap-4 py-3 hover:bg-bg-2">
                {hits.length > 0 && (
                  <span aria-hidden className="flex shrink-0 -space-x-2">
                    {hits.slice(0, 3).map((h) => <StockLogo key={h} symbol={h} size="sm" animated={false} className="ring-2 ring-bg" />)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{scan.name}</span>
                  <span className="block truncate text-sm t-muted">{hits.length ? hits.slice(0, 3).map((s) => rows[s].n).join(", ") : scan.finds}</span>
                </span>
                {data && <span className="text-xl font-semibold tabular-nums">{hits.length}</span>}
                <ChevronRight className="h-4 w-4 shrink-0 t-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
      {data && <p className="mt-3 t-caption">Number of stocks passing each scan, using prices up to {asOfLabel(data.snap.asOf)}. Not advice.</p>}
    </div>
  );
}
