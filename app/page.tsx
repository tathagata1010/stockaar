import { CalcTeaser } from "@/components/calculators/CalcTeaser";
import { HomeDeck } from "@/components/today/HomeDeck";
import { FundTeaser } from "@/components/funds/FundTeaser";
import { CALCS } from "@/lib/calc";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { DotsTeaser } from "@/components/dots/Teaser";
import { DailyRow } from "@/components/desk/DailyRow";
import { Greeting, Habit } from "@/components/desk/Welcome";
import { BlindTeaser } from "@/components/you/BlindTeaser";
import { ForYou } from "@/components/you/Touches";
import { YourDesk } from "@/components/desk/YourDesk";
import { StoriesRow } from "@/components/film/StoriesRow";
import { AskMarket } from "@/components/home/AskMarket";
import { FieldSection, FieldWaiting, TellingSection, TellingWaiting } from "@/components/home/FieldSection";
import { MarketStrip } from "@/components/home/MarketStrip";
import { Sky, SkyWaiting } from "@/components/home/Sky";
import { YourMoney } from "@/components/holdings/YouHold";
import { NewYear } from "@/components/newyear/NewYear";
import { Jobs } from "@/components/home/Jobs";
import { ToolTiles } from "@/components/home/ToolTiles";
import { Footer } from "@/components/Footer";
import { NewsletterForm } from "@/components/NewsletterForm";
import { FiveSteps } from "@/components/NextSteps";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { TrackRecord } from "@/components/scans/TrackRecord";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";
import { twelveOf } from "@/lib/twelve";
import { APP_NAME } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

const FAQS = [
  { q: "Is it free?", a: "Yes. Every feature is free right now. Paid plans have not launched, and you do not need a card to sign up." },
  { q: "Where do the numbers come from?", a: "Prices and company figures come from Yahoo Finance and NSE. Prices can be about 15 minutes late, so do not use them to time a trade." },
  { q: "Do you tell me what to buy?", a: `No. Scans and scores describe what prices and reports show. ${APP_NAME} is not registered with SEBI as a Research Analyst or Investment Adviser, and nothing here is investment advice.` },
  { q: "Do I need an account?", a: "Not for research. Sign up for a watchlist, email alerts and AI summaries. You can export or delete your data at any time." },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="page" tabIndex={-1} className="mx-auto max-w-[1280px] px-4 outline-none sm:px-6">
        <section className="grid grid-cols-1 items-center gap-x-14 gap-y-6 pb-10 pt-5 sm:pt-8 lg:grid-cols-[1fr_1.05fr] lg:pt-10">
          <div className="min-w-0">
            <div className="for-new">
              <h1 className="font-semibold sm:text-lg">Ask about {NSE_SYMBOLS.length} Indian stocks</h1>
              <p className="mt-0.5 text-sm t-mid sm:text-base">Every answer shows its rule. Free, with no login.</p>
            </div>
            <div className="for-known max-w-xl"><Suspense fallback={<SkyWaiting><Greeting /></SkyWaiting>}><Sky><Greeting /></Sky></Suspense></div>
            <Habit />
            <div className="mt-4 max-w-xl"><AskMarket /></div>
            <div className="for-new mt-6 max-w-xl sm:mt-8"><Suspense fallback={<TellingWaiting />}><TellingSection /></Suspense></div>
            <Jobs className="mt-5" />
            <YourMoney className="mt-5 max-w-xl" />
            <DailyRow regulars className="for-known mt-6" />
            <ForYou className="mt-5" />
          </div>
          <div className="min-w-0"><Suspense fallback={<FieldWaiting />}><FieldSection /></Suspense></div>
        </section>

        <Suspense fallback={null}><NewYear className="mb-10" /></Suspense>
        <HomeDeck className="pb-10" />
        <YourDesk onlyIfKnown className="pb-10" />
        <Suspense fallback={<div className="h-28 rounded-lg shimmer" />}><MarketStrip /></Suspense>

        <div className="pt-10"><Suspense fallback={<div className="h-32 rounded-lg shimmer" />}><Stories /></Suspense></div>
        <div className="swipe mt-8 grid gap-4 max-sm:[&>*]:!basis-[90%] lg:grid-cols-2">
          <Suspense fallback={<div className="h-48 rounded-lg shimmer" />}><DotsTeaser /></Suspense>
          <Suspense fallback={<div className="h-48 rounded-lg shimmer" />}><BlindTeaser /></Suspense>
          <Suspense fallback={<div className="h-48 rounded-lg shimmer" />}><FundTeaser /></Suspense>
          <CalcTeaser count={CALCS.length} />
        </div>

        <section className="tools-home pt-10">
          <h2 className="t-hero">Tools you will come back to</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed t-mid">Free, with no login, and showing today&apos;s own figures.</p>
          <div className="mt-5"><Suspense fallback={<div className="h-64 rounded-lg shimmer" />}><ToolTiles /></Suspense></div>
          <FiveSteps className="mt-4 max-lg:hidden" />
        </section>

        <section className="for-new pt-12 max-sm:hidden">
          <h2 className="t-hero">Most lists of hot stocks never tell you this</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed t-mid">We replay each price scan on the past year and show what happened next, beside what any stock did. Often the list was no better. You should know that before you use it.</p>
          <div className="mt-6"><Suspense fallback={<div className="h-64 rounded-lg shimmer" />}><Proof /></Suspense></div>
        </section>

        <section className="grid grid-cols-1 gap-x-16 gap-y-10 py-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className="t-hero">A short market email, weekday mornings</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed t-mid">What moved, what is due today and one thing to read. Unsubscribe with one click.</p>
            <div className="max-w-md [&>form]:mx-0 [&>div]:mx-0"><NewsletterForm /></div>
          </div>
          <div className="for-new">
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

async function Stories() {
  const data = await getScanData();
  return data && <StoriesRow list={twelveOf(data)} />;
}

const PROOF = ["fresh-52-week-highs", "volume-surge"];

async function Proof() {
  const data = await getScanData();
  const ready = data && PROOF.filter((id) => data.snap.record.scans[id]);
  if (!data || !ready?.length) return <p className="text-sm t-muted">The track record appears once market data has loaded.</p>;
  return (
    <div className="swipe grid grid-cols-1 gap-x-8 lg:grid-cols-2 max-sm:[&>*]:!basis-[90%]">
      {ready.map((id) => (
        <div key={id}>
          <h3 className="mb-2 t-h3"><Link href={`/scans/${id}`} className="underline-offset-4 hover:underline">{findScan(id)!.name}</Link></h3>
          <TrackRecord id={id} record={data.snap.record} priceRule />
        </div>
      ))}
    </div>
  );
}
