import Link from "next/link";
import { Suspense } from "react";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { getIpos, type Ipo } from "@/lib/ipo-calendar";
import { Preparing } from "@/components/scans/Preparing";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { PageFooter } from "@/components/PageFooter";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { cn, formatINR } from "@/lib/utils";
import { Calendar, Rocket, Clock } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 600;

export const metadata = preview({
  title: "Earnings Calendar: Upcoming Indian Results and IPOs",
  description: "Upcoming earnings, dividends, splits, and corporate actions for NSE and BSE listed companies.",
  alternates: { canonical: "/calendar" },
  keywords: ["earnings calendar India", "results calendar NSE", "dividend dates India"],
});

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

const WEEK = 7 * 24 * 60 * 60 * 1000;
/** The weeks that have results in them, soonest first. */
function byWeek(rows: EarningsRow[]): [number, EarningsRow[]][] {
  const out = new Map<number, EarningsRow[]>();
  for (const r of rows) { const w = startOfWeekIST(new Date(r.earningsDate)).getTime(); out.set(w, [...(out.get(w) ?? []), r]); }
  return [...out].sort((a, b) => a[0] - b[0]);
}
const DRAWN = 3;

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
        <StickySection id="results">
          <Suspense fallback={<SectionSkeleton h={420} />}><Weeks /></Suspense>
        </StickySection>
        <StickySection id="all-dates">
          <Suspense fallback={<SectionSkeleton h={420} />}><AllDates /></Suspense>
        </StickySection>
        <StickySection id="ipos">
          <Suspense fallback={<><h2 className="mb-3 t-h2">Upcoming IPOs</h2><SectionSkeleton h={260} /></>}>
            <IpoSection />
          </Suspense>
        </StickySection>
      </StickyScrollLayout>
      <PageFooter page="calendar" />
    </AppShell>
  );
}

async function HeroStats() {
  const [earnings, { ipos }] = await Promise.all([getEarnings(), getIpos()]);
  const openIpos = ipos.filter((i) => i.status !== "Closed");
  return (
    <p className="text-sm t-mid">
      {earnings.length > 0 && <>{earnings.length} companies have a results date, the first on {fmtDate(earnings[0].earningsDate)}. </>}{openIpos.length} {openIpos.length === 1 ? "IPO" : "IPOs"} listed.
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
  const weeks = byWeek(await getEarnings()), thisWeek = startOfWeekIST(new Date()).getTime();
  if (!weeks.length) return <><h2 className="mb-3 t-h2">Results</h2><p className="card p-5 text-sm t-muted">No company we cover has given a results date yet.</p></>;
  return (
    <div className="space-y-8">
      {weeks.slice(0, DRAWN).map(([at, rows]) => (
        <section key={at}>
          <h2 className="t-h2">{at === thisWeek ? "This week" : at === thisWeek + WEEK ? "Next week" : `Week of ${new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}`}</h2>
          <p className="mb-3 mt-0.5 text-sm t-muted">{rows.length} {rows.length === 1 ? "company reports" : "companies report"}, largest first each day</p>
          <WeekStrip rows={rows} />
        </section>
      ))}
    </div>
  );
}

async function AllDates() {
  const rows = await getEarnings();
  return rows.length ? <><SectionHeading title="Every date" /><EarningsList rows={rows} /></> : null;
}

/** One card a day, the largest companies first. */
function WeekStrip({ rows }: { rows: EarningsRow[] }) {
  const key = (ts: number) => new Date(ts).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const byDay = new Map<string, EarningsRow[]>();
  for (const r of rows) byDay.set(key(r.earningsDate), [...(byDay.get(key(r.earningsDate)) ?? []), r]);
  const today = key(Date.now());
  return (
    <ul className="swipe grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {[...byDay].sort((a, b) => a[0].localeCompare(b[0])).map(([d, list]) => {
        const sorted = [...list].sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0));
        const at = new Date(`${d}T12:00:00Z`);
        return (
          <li key={d} className={cn("card p-4", d === today && "border-mark")}>
            <div className="flex items-baseline justify-between gap-2">
              <span><span className="text-2xl font-semibold tabular-nums">{at.getUTCDate()}</span> <span className="text-sm t-mid">{at.toLocaleDateString("en-IN", { weekday: "short", month: "short", timeZone: "UTC" })}</span></span>
              <span className="text-xs t-muted">{d === today ? "Today" : `${list.length} due`}</span>
            </div>
            <ul className="mt-3 space-y-2">
              {sorted.slice(0, 7).map((r) => <li key={r.entry.symbol}><Link prefetch={false} href={`/stock/${encodeURIComponent(r.entry.symbol)}`} className="flex items-center gap-2 text-sm hover:underline"><StockLogo symbol={r.entry.symbol} size="xs" /><span className="truncate">{r.entry.name}</span></Link></li>)}
            </ul>
            {sorted.length > 7 && <details className="mt-2 text-sm"><summary className="cursor-pointer t-muted">{sorted.length - 7} more</summary><p className="mt-1 leading-relaxed">{sorted.slice(7).map((r, i) => <span key={r.entry.symbol}>{i > 0 && ", "}<Link prefetch={false} href={`/stock/${encodeURIComponent(r.entry.symbol)}`} className="hover:underline">{r.entry.name}</Link></span>)}</p></details>}
          </li>
        );
      })}
    </ul>
  );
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
      <h2 className="t-h2">IPOs open or coming up <span className="ml-1 text-sm font-normal t-muted">{ipos.length}</span></h2>
      {source !== "nse" && <p className="mt-0.5 text-sm t-muted">{source === "snapshot" ? "From our last saved copy of NSE's list." : "NSE's list is not loading, so this may be out of date."}</p>}
      {ipos.length === 0 ? (
        <p className="card mt-3 p-5 text-sm t-muted">No IPO is open or announced right now.</p>
      ) : (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ipos.map((ipo) => (
            <li key={`${ipo.name}-${ipo.openDate}`} className="card flex flex-col p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold leading-snug">{ipo.name}</h3>
                <span className={cn("chip shrink-0", ipo.status === "Open" && "chip-accent")}>{ipo.status === "Open" ? "Open now" : "Coming up"}</span>
              </div>
              <Dates ipo={ipo} />
              <dl className="mt-auto grid grid-cols-3 gap-3 pt-4 text-sm">
                <div><dt className="text-xs t-muted">Price</dt><dd className="font-medium">{ipo.priceBandMin > 0 ? `₹${ipo.priceBandMin} to ₹${ipo.priceBandMax}` : "Not set yet"}</dd></div>
                <div><dt className="text-xs t-muted">One lot costs</dt><dd className="font-medium">{ipo.lotSize && ipo.priceBandMax > 0 ? formatINR(ipo.lotSize * ipo.priceBandMax) : "—"}</dd></div>
                <div><dt className="text-xs t-muted">Issue size</dt><dd className="font-medium">{ipo.issueSize || "—"}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Opens, closes and lists on one line, with a mark for today. */
function Dates({ ipo }: { ipo: Ipo }) {
  const points = [["Opens", ipo.openDate], ["Closes", ipo.closeDate], ...(ipo.listingDate ? [["Lists", ipo.listingDate]] : [])] as [string, string][];
  const done = points.filter(([, d]) => new Date(d).getTime() <= Date.now()).length;
  return (
    <ol className="mt-4 flex">
      {points.map(([label, d], i) => (
        <li key={label} className="relative flex-1 text-xs">
          {i < points.length - 1 && <span aria-hidden className={cn("absolute left-0 right-0 top-[5px] h-0.5", i < done - 1 ? "bg-mark" : "bg-bg-2")} />}
          <span aria-hidden className={cn("relative block h-3 w-3 rounded-full border-2", i < done ? "border-mark bg-mark" : "border-border-strong bg-card")} />
          <span className="mt-1.5 block t-muted">{label}</span><span className="block font-medium">{fmtDateStr(d)}</span>
        </li>
      ))}
    </ol>
  );
}

function SectionSkeleton({ h = 256 }: { h?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h }} />;
}
