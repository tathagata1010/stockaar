import { Suspense } from "react";
import { AnnouncementList } from "@/components/AnnouncementList";
import { Regroup } from "@/components/anim/Regroup";
import { PageFooter } from "@/components/PageFooter";
import { KEEP_DAYS, KINDS, getAnnouncements } from "@/lib/announcements";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { filingsOf } from "@/lib/regroup";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "NSE Company Announcements That Matter",
  description: "Orders won, results, dividends, acquisitions, leadership changes and trouble, from NSE filings. Routine notices are left out. Free, no login.",
  alternates: { canonical: "/announcements" },
});

export default function AnnouncementsPage() {
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Company announcements</h1>
        <p className="mt-1 text-sm t-mid">What companies told the exchange, sorted by kind.<span className="max-sm:hidden"> Trading-window notices, newspaper cuttings and other routine filings are left out.</span></p>
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter page="announcements" />
    </main>
  );
}

async function Body() {
  const found = await getAnnouncements();
  if (!found) return <p className="text-sm t-mid">NSE is not answering right now. Try again in a few minutes.</p>;
  const { items } = found;
  const since = new Date(found.since).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  if (!items.length) return <p className="text-sm t-mid">Nothing beyond routine notices since {since}.</p>;
  const covered = new Set(NSE_SYMBOLS.map((s) => s.symbol));
  return (
    <>
      {items.length >= 20 && <section className="card mb-6 p-4 sm:p-5"><Regroup data={filingsOf(items, KINDS, covered)} label="Sorted by" noun="announcement" hash="#news" /></section>}
      <AnnouncementList items={items} kinds={KINDS} covered={[...new Set(items.map((i) => i.symbol))].filter((s) => covered.has(s))} />
      <p className="mt-4 max-w-3xl t-caption">Covers filings since {since}, kept for {KEEP_DAYS} days. Sorted automatically from the wording of each filing, so a few will be in the wrong place. Read the filing itself before relying on it.</p>
    </>
  );
}
