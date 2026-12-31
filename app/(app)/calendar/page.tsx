import Link from "next/link";
import { Suspense } from "react";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { IpoTeaser } from "@/components/ipos/IpoTeaser";
import { Preparing } from "@/components/scans/Preparing";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { PageFooter } from "@/components/PageFooter";
import { ResultsMonth } from "@/components/ResultsMonth";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { formatINR } from "@/lib/utils";
import { Calendar, Rocket, Clock } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 600;

export const metadata = preview({
  title: "Earnings Calendar: Upcoming Results in India",
  description: "Upcoming earnings, dividends, splits, and corporate actions for NSE and BSE listed companies.",
  alternates: { canonical: "/calendar" },
  keywords: ["earnings calendar India", "results calendar NSE", "dividend dates India"],
});

type EarningsRow = UniverseRow & { earningsDate: number };

function daysUntil(ts: number): number {
  return Math.round((ts - Date.now()) / (24 * 60 * 60 * 1000));
}

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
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
    { id: "results", label: "Results by day", icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "all-dates", label: "Every date", icon: <Clock className="h-3.5 w-3.5" /> },
    { id: "ipos", label: "IPOs", icon: <Rocket className="h-3.5 w-3.5" /> },
  ];

  const hero = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="t-hero">Who reports next</h1>
        <p className="mt-1 text-sm t-mid">Companies about to give their results, day by day.</p>
      </div>
      <Suspense fallback={<HeroStatsSkeleton />}>
        <HeroStats />
      </Suspense>
    </div>
  );

  return (
    <AppShell>
      <StickyScrollLayout hero={hero} sections={sections}>
        <StickySection id="results">
          <Suspense fallback={<SectionSkeleton h={420} />}><Weeks /></Suspense>
        </StickySection>
        <StickySection id="all-dates">
          <Suspense fallback={<SectionSkeleton h={420} />}><AllDates /></Suspense>
        </StickySection>
        <StickySection id="ipos">
          <Suspense fallback={<SectionSkeleton h={160} />}><IpoTeaser /></Suspense>
        </StickySection>
      </StickyScrollLayout>
      <PageFooter page="calendar" />
    </AppShell>
  );
}

async function HeroStats() {
  const earnings = await getEarnings();
  return (
    <p className="text-sm t-mid">
      {earnings.length > 0 && <>{earnings.length} companies have a results date, the first on {fmtDate(earnings[0].earningsDate)}.</>}
    </p>
  );
}

function HeroStatsSkeleton() {
  return (
    <div className="h-5 w-72 rounded shimmer" />
  );
}

async function Weeks() {
  if (!(await getUniverse()).length) return <Preparing what="results dates" />;
  const rows = await getEarnings();
  if (!rows.length) return <><h2 className="mb-3 t-h2">Results</h2><p className="card p-5 text-sm t-muted">No company we cover has given a results date yet.</p></>;
  const key = (ts: number) => new Date(ts).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }), byDay = new Map<string, EarningsRow[]>();
  for (const r of rows) byDay.set(key(r.earningsDate), [...(byDay.get(key(r.earningsDate)) ?? []), r]);
  const days = [...byDay].sort((a, b) => a[0].localeCompare(b[0])).map(([day, list]) => ({ day, list: list.sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0)).map((r) => ({ s: r.entry.symbol, n: r.entry.name })) }));
  return <ResultsMonth days={days} today={key(Date.now())} />;
}

async function AllDates() {
  const rows = await getEarnings();
  return rows.length ? <><SectionHeading title="Every date" /><EarningsList rows={rows} /></> : null;
}

function SectionHeading({ title }: { title: string }) {
  return <h2 className="mb-3 t-h2">{title}</h2>;
}

function EarningsList({ rows }: { rows: EarningsRow[] }) {
  return (
    <>
      <Dated rows={rows.slice(0, 25)} />
      {rows.length > 25 && <details className="group mt-3"><summary className="btn-ghost inline-flex cursor-pointer list-none group-open:hidden">Show the other {rows.length - 25}</summary><Dated rows={rows.slice(25)} /></details>}
    </>
  );
}
function Dated({ rows }: { rows: EarningsRow[] }) {
  return (
    <div className="overflow-x-auto card">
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

function SectionSkeleton({ h = 256 }: { h?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h }} />;
}
