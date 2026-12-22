import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { getScanData } from "@/lib/scan-data";
import { SCANS } from "@/lib/scans";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Quarterly Results Tracker for NSE Companies",
  description: "Latest quarterly sales and profit growth for NSE companies, with a four-quarter profit chart for each. Sort, filter and download. Free, no login.",
  alternates: { canonical: "/results" },
};

export default function ResultsPage() {
  return (
    <main>
      <div className="page-head flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-hero">Quarterly results</h1>
          <p className="mt-1 text-sm t-mid">How each company&apos;s latest quarter compares with the same quarter last year.</p>
        </div>
        <Link href="/calendar" className="btn-ghost">Who reports next</Link>
      </div>
      <Suspense fallback={<div className="h-[640px] rounded-lg shimmer" />}><Body /></Suspense>
      <PageFooter kind="market" page="results" />
    </main>
  );
}

const quarter = (end: string) => new Date(end).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

async function Body() {
  const data = await getScanData();
  if (!data) return <Preparing what="results" />;
  const { results } = data;
  const rows = Object.values(results.rows).filter((r) => r.q);
  if (!rows.length) return <p className="text-sm t-muted">Quarterly figures have not loaded yet. Try again in a few minutes.</p>;

  // Season summary: the newest quarter that a meaningful number of companies have reported.
  const byQuarter = new Map<string, number>();
  for (const r of rows) byQuarter.set(r.q!, (byQuarter.get(r.q!) ?? 0) + 1);
  const latest = [...byQuarter].filter(([, n]) => n >= 25).sort((a, b) => b[0].localeCompare(a[0]))[0]?.[0] ?? rows[0].q!;
  const season = rows.filter((r) => r.q === latest);
  const known = season.filter((r) => r.ey !== null);
  const up = known.filter((r) => r.ey! > 0).length;
  const middle = known.map((r) => r.ey!).sort((a, b) => a - b)[Math.floor(known.length / 2)];
  const scans = SCANS.filter((s) => s.group === "Results" || s.id === "profit-sliding");

  return (
    <>
      <p className="max-w-3xl text-lg leading-relaxed">
        {season.length} companies have reported the quarter that ended in {quarter(latest)}.{" "}
        {known.length >= 25 && `Profit rose at ${Math.round((up / known.length) * 100)}% of those with a year-ago figure, and the middle company's profit ${middle >= 0 ? "grew" : "fell"} ${Math.abs(middle).toFixed(0)}%.`}
      </p>
      <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
        {scans.map((s) => (
          <li key={s.id}>
            <Link href={`/scans/${s.id}`} className="group block">
              <span className="block text-2xl font-semibold tabular-nums">{results.counts[s.id]}</span>
              <span className="block text-sm font-medium group-hover:underline">{s.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8">
        <ScanTable rows={rows} columns={["q", "ry", "ey", "qp", "p", "d", "r3m", "pe", "mc"]} sortBy="mc" filename="quarterly-results" />
      </div>
      <p className="mt-3 max-w-3xl t-caption">Growth compares the latest quarter with the same quarter a year earlier. Net profit can include one-off gains. Figures come from Yahoo Finance and can trail a company&apos;s own filing by a few days.</p>
    </>
  );
}
