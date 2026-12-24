import Link from "next/link";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { ScanTable } from "@/components/scans/ScanTable";
import { ScanArt } from "@/components/scans/ScanArt";
import { Panel } from "@/components/ui/Panel";
import { CountBars, StatTile } from "@/components/ui/Visuals";
import { getScanData } from "@/lib/scan-data";
import { SCANS } from "@/lib/scans";
import { cn } from "@/lib/utils";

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
      <PageFooter page="results" />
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
  const sectors = new Map<string, typeof known>();
  for (const r of known) sectors.set(r.sec, [...(sectors.get(r.sec) ?? []), r]);
  const bySector = [...sectors].filter(([, l]) => l.length >= 8)
    .map(([label, l]) => ({ label, count: Math.round((l.filter((r) => r.ey! > 0).length / l.length) * 100), href: `/sectors/${encodeURIComponent(label)}` })).sort((a, b) => b.count - a.count).slice(0, 9);
  const scans = SCANS.filter((s) => s.group === "Results" || s.id === "profit-sliding");

  return (
    <>
      <p className="max-w-3xl text-lg leading-relaxed">
        {season.length} companies have reported the quarter that ended in {quarter(latest)}.{" "}
        {known.length >= 25 && `Profit rose at ${Math.round((up / known.length) * 100)}% of those with a year-ago figure, and the middle company's profit ${middle >= 0 ? "grew" : "fell"} ${Math.abs(middle).toFixed(0)}%.`}
      </p>
      <ul className="swipe mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5 max-sm:[&>*]:!basis-[44%]">
        {scans.map((s) => <li key={s.id}><StatTile href={`/scans/${s.id}`} art={<ScanArt id={s.id} group={s.group} />} value={results.counts[s.id]} label={s.name} className="h-full" /></li>)}
      </ul>
      {known.length >= 25 && (
        <div className="swipe mt-4 grid gap-4 lg:grid-cols-2 max-sm:[&>*]:!basis-[92%]">
          <Panel title="How far profit moved" lead={`${up} earned more than a year ago and ${known.length - up} did not. ${known.filter((r) => r.ey! > 100).length} more than doubled their profit`}>
            <Spread values={known.map((r) => r.ey!)} />
          </Panel>
          <Panel title="Which sectors grew" lead={bySector.length ? `${bySector[0].label} did best: ${bySector[0].count}% of them earned more than a year ago` : undefined}>
            <CountBars rows={bySector} format={(n) => `${n}%`} most={100} />
          </Panel>
        </div>
      )}
      <div className="mt-8">
        <ScanTable rows={rows} columns={["q", "ry", "ey", "qp", "p", "d", "r3m", "pe", "mc"]} sortBy="mc" filename="quarterly-results" />
      </div>
      <p className="mt-3 max-w-3xl t-caption">Growth compares the latest quarter with the same quarter a year earlier. Net profit can include one-off gains. Figures come from Yahoo Finance and can trail a company&apos;s own filing by a few days.</p>
    </>
  );
}

const STEPS: [string, number, number][] = [["Halved or worse", -Infinity, -50], ["Down 20 to 50%", -50, -20], ["Down up to 20%", -20, 0], ["Up to 20%", 0, 20], ["Up 20 to 50%", 20, 50], ["Up 50 to 100%", 50, 100], ["More than doubled", 100, Infinity]];
/** How many companies landed in each band of growth, falls in red and rises in green. */
function Spread({ values }: { values: number[] }) {
  const counts = STEPS.map(([, lo, hi]) => values.filter((v) => v > lo && v <= hi).length), top = Math.max(...counts, 1);
  return (
    <ol className="flex h-56 items-end gap-2">
      {STEPS.map(([label, , hi], i) => (
        <li key={label} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
          <span className="text-sm font-medium tabular-nums">{counts[i]}</span>
          <span aria-hidden className={cn("col-in mt-1 rounded-t", hi <= 0 ? "bg-danger" : "bg-accent")} style={{ height: `${(counts[i] / top) * 130 + 2}px`, ["--i" as string]: i, opacity: [1, 0.7, 0.45, 0.45, 0.6, 0.8, 1][i] }} />
          <span className="mt-1.5 h-10 text-[11px] leading-tight t-muted">{label}</span>
        </li>
      ))}
    </ol>
  );
}
