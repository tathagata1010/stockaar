import Link from "next/link";
import { Suspense } from "react";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { getIpos } from "@/lib/ipo-calendar";
import { Preparing } from "@/components/scans/Preparing";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { formatINR } from "@/lib/utils";
import { Calendar, Rocket, Clock } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";
export const revalidate = 600;

export const metadata = {
  title: "Earnings Calendar: Upcoming Indian Results and IPOs",
  description: "Upcoming earnings, dividends, splits, and corporate actions for NSE and BSE listed companies.",
  alternates: { canonical: "/calendar" },
  keywords: ["earnings calendar India", "results calendar NSE", "dividend dates India"],
};

type EarningsRow = UniverseRow & { earningsDate: number };

function startOfWeekIST(d: Date): Date {
  const ist = new Date(d.getTime() + 5.5 * 60 * 60 * 1000);
  ist.setUTCHours(0, 0, 0, 0);
  const dow = ist.getUTCDay();
  const back = (dow + 6) % 7;
  ist.setUTCDate(ist.getUTCDate() - back);
  return new Date(ist.getTime() - 5.5 * 60 * 60 * 1000);
}

function daysUntil(ts: number): number {
  return Math.round((ts - Date.now()) / (24 * 60 * 60 * 1000));
}

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDateStr(s: string): string {
  return new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

type Window = "this-week" | "next-week" | "later";

function bucket(earningsAll: EarningsRow[]) {
  const nowDate = new Date();
  const thisWeekStart = startOfWeekIST(nowDate);
  const nextWeekStart = new Date(thisWeekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  const weekAfter = new Date(thisWeekStart.getTime() + 14 * 24 * 60 * 60 * 1000);
  return {
    thisWeek: earningsAll.filter((r) => r.earningsDate >= thisWeekStart.getTime() && r.earningsDate < nextWeekStart.getTime()),
    nextWeek: earningsAll.filter((r) => r.earningsDate >= nextWeekStart.getTime() && r.earningsDate < weekAfter.getTime()),
    later: earningsAll.filter((r) => r.earningsDate >= weekAfter.getTime()),
  };
}

async function getEarnings(): Promise<EarningsRow[]> {
  const universe = await getUniverse();
  return universe
    .filter((r): r is EarningsRow => !!r.fundamentals?.earningsDate)
    .map((r) => ({ ...r, earningsDate: r.fundamentals!.earningsDate! }))
    .filter((r) => r.earningsDate > Date.now() - 24 * 60 * 60 * 1000)
    .sort((a, b) => a.earningsDate - b.earningsDate);
}

export default function CalendarPage() {
  const sections: TS[] = [
    { id: "this-week", label: "This week", icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "next-week", label: "Next week", icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "later", label: "Later", icon: <Clock className="h-3.5 w-3.5" /> },
    { id: "ipos", label: "Upcoming IPOs", icon: <Rocket className="h-3.5 w-3.5" /> },
  ];

  const hero = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="t-hero">Results and IPOs</h1>
        <p className="mt-1 text-sm t-mid">Companies about to report, and new issues coming to market.</p>
      </div>
      <Suspense fallback={<HeroStatsSkeleton />}>
        <HeroStats />
      </Suspense>
    </div>
  );

  return (
    <AppShell>
      <StickyScrollLayout hero={hero} sections={sections}>
        <StickySection id="this-week">
          <SectionHeading title="Results this week" />
          <Suspense fallback={<SectionSkeleton h={220} />}>
            <EarningsBucket which="this-week" empty="No earnings reports this week." />
          </Suspense>
        </StickySection>
        <StickySection id="next-week">
          <SectionHeading title="Results next week" />
          <Suspense fallback={<SectionSkeleton h={220} />}>
            <EarningsBucket which="next-week" empty="No earnings reports next week." />
          </Suspense>
        </StickySection>
        <StickySection id="later">
          <SectionHeading title="Results later" />
          <Suspense fallback={<SectionSkeleton h={220} />}>
            <EarningsBucket which="later" empty="No upcoming earnings further out." />
          </Suspense>
        </StickySection>
        <StickySection id="ipos">
          <Suspense fallback={<><h2 className="mb-3 t-h2">Upcoming IPOs</h2><SectionSkeleton h={260} /></>}>
            <IpoSection />
          </Suspense>
        </StickySection>
      </StickyScrollLayout>
      <PageFooter kind="market" page="calendar" />
    </AppShell>
  );
}

async function HeroStats() {
  const [earnings, { ipos }] = await Promise.all([getEarnings(), getIpos()]);
  const openIpos = ipos.filter((i) => i.status !== "Closed");
  const { thisWeek, nextWeek, later } = bucket(earnings);
  return (
    <p className="text-sm t-mid">
      {thisWeek.length} {thisWeek.length === 1 ? "company reports" : "companies report"} this week, {nextWeek.length} next week, {later.length} later. {openIpos.length} {openIpos.length === 1 ? "IPO" : "IPOs"} listed.
    </p>
  );
}

function HeroStatsSkeleton() {
  return (
    <div className="h-5 w-72 rounded shimmer" />
  );
}

async function EarningsBucket({ which, empty }: { which: Window; empty: string }) {
  if (!(await getUniverse()).length) return which === "this-week" ? <Preparing what="results dates" /> : null;
  const earnings = await getEarnings();
  const buckets = bucket(earnings);
  const rows = which === "this-week" ? buckets.thisWeek : which === "next-week" ? buckets.nextWeek : buckets.later;
  return <EarningsList rows={rows} empty={empty} />;
}

function SectionHeading({ title }: { title: string }) {
  return <h2 className="mb-3 t-h2">{title}</h2>;
}

function EarningsList({ rows, empty }: { rows: EarningsRow[]; empty: string }) {
  if (rows.length === 0) {
    return <p className="surface rounded-lg p-6 t-body t-muted">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="data-table">
        <thead><tr><th scope="col">Company</th><th scope="col">Expected date</th><th scope="col">When</th><th scope="col">Price</th><th scope="col">Day</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const d = daysUntil(r.earningsDate);
            return (
              <tr key={r.entry.symbol}>
                <td>
                  <Link prefetch={false} href={`/stock/${r.entry.symbol}`} className="flex w-44 items-center gap-2.5 hover:underline sm:w-72">
                    <StockLogo symbol={r.entry.symbol} size="xs" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.entry.name}</span>
                      <span className="block truncate t-caption">{r.entry.symbol}</span>
                    </span>
                  </Link>
                </td>
                <td>{fmtDate(r.earningsDate)}</td>
                <td className={d <= 2 ? "font-medium" : "t-muted"}>{d <= 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`}</td>
                <td>{r.quote ? formatINR(r.quote.lastPrice) : "—"}</td>
                <td><Delta value={r.quote?.changePct} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function IpoSection() {
  return <IpoSectionInner />;
}

async function IpoSectionInner() {
  const { ipos: all, source } = await getIpos();
  const ipos = all
    .filter((i) => i.status !== "Closed")
    .sort((a, b) => new Date(a.openDate).getTime() - new Date(b.openDate).getTime());
  return (
    <>
      <h2 className="mb-3 flex items-center gap-2 t-h2">
        Upcoming IPOs
        <span className="t-caption t-muted t-num">({ipos.length})</span>
        {source !== "nse" && (
          <span className="rounded-full bg-bg-2 px-2 py-0.5 text-[11px] t-muted ring-1 ring-hairline">
            {source === "snapshot" ? "saved copy" : "may be out of date"}
          </span>
        )}
      </h2>
      {ipos.length === 0 ? (
        <p className="surface rounded-lg p-6 t-body t-muted">No IPOs upcoming.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="data-table">
            <thead><tr><th scope="col">Company</th><th scope="col">Status</th><th scope="col">Opens</th><th scope="col">Closes</th><th scope="col">Price band</th><th scope="col">Lot</th><th scope="col">Issue size</th><th scope="col">Lists</th></tr></thead>
            <tbody>
              {ipos.map((ipo) => (
                <tr key={`${ipo.name}-${ipo.openDate}`}>
                  <td className="font-medium">{ipo.name}</td>
                  <td className={ipo.status === "Open" ? "font-medium" : "t-muted"}>{ipo.status}</td>
                  <td>{fmtDateStr(ipo.openDate)}</td>
                  <td>{fmtDateStr(ipo.closeDate)}</td>
                  <td>{ipo.priceBandMin > 0 ? `₹${ipo.priceBandMin} to ₹${ipo.priceBandMax}` : "Not announced"}</td>
                  <td>{ipo.lotSize || "—"}</td>
                  <td>{ipo.issueSize || "—"}</td>
                  <td>{ipo.listingDate ? fmtDateStr(ipo.listingDate) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function SectionSkeleton({ h = 256 }: { h?: number }) {
  return <div className="shimmer rounded-2xl" style={{ height: h }} />;
}
