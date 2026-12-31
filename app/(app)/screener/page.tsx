import { getVolumeView } from "@/lib/volume-store";
import { Suspense } from "react";
import { PageFooter } from "@/components/PageFooter";
import { ScreenerControls } from "@/components/ScreenerControls";
import { AskScan } from "@/components/scans/AskScan";
import { Preparing } from "@/components/scans/Preparing";
import { Refine } from "@/components/scans/Refine";
import { Sieve } from "@/components/scans/Sieve";
import { ScanTable, type ColumnId, type NumKey } from "@/components/scans/ScanTable";
import { readRule } from "@/lib/formula";
import { getInstFlows } from "@/lib/inst-flows";
import { allIndustries } from "@/lib/nse-symbols";
import { asOfLabel } from "@/lib/scan-data";
import { scansFor, toScanRow } from "@/lib/scans";
import { FILTERS, FILTER_BY_NAME, isActive, screen, type ScreenParams } from "@/lib/screen";
import { nextFor } from "@/lib/screen-next";
import { getTechnicals } from "@/lib/technical-universe";
import { getUniverse } from "@/lib/universe";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "Indian Stock Screener in Plain English or Hindi",
  description: `Describe the NSE stocks you want in plain English or Hindi, or set ${FILTERS.length} filters on strength, value, quality, growth and debt. Free, no login.`,
  alternates: { canonical: "/screener" },
});

type Props = { searchParams: Promise<ScreenParams> };

export default async function ScreenerPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Stock screener</h1>
        <p className="mt-1 text-sm t-mid">Say what you are looking for, or set the filters yourself. You always see the exact rules.</p>
        <div className="mt-4 max-w-3xl"><AskScan examples={!Object.keys(params).length} /></div>
      </div>
      <ScreenerControls industries={allIndustries()} searchParams={params}>
        <Suspense fallback={<div className="h-[60vh] rounded-lg shimmer" />}>
          <Results params={params} />
        </Suspense>
      </ScreenerControls>
      <PageFooter page="screener" />
    </main>
  );
}

/** Puts the columns a filter reads into the table, so results can be checked at a glance. */
const COLUMN_FOR: Record<string, ColumnId> = {
  strengthMin: "st", strengthMax: "st", r1mMin: "r1m", r3mMin: "r3m", r3mMax: "r3m", r1yMin: "r1y", r1yMax: "r1y", offHighMax: "hi", offHighMin: "hi",
  rsiMin: "rsi", rsiMax: "rsi", volMin: "vol", peMin: "pe", peMax: "pe", divMin: "dy", roeMin: "roe", deMax: "deb", revGrowMin: "ry", earnGrowMin: "ey", scoreMin: "sc", stage: "stage", outlook: "ol",
  roceMin: "rc", fscoreMin: "fs", cashMin: "cf", fcfyMin: "fy", impliedMax: "ig", sales3Min: "s3", profit3Min: "p3",
};
const USUAL: ColumnId[] = ["sp", "st", "p", "d", "r1y", "pe", "ey", "mc"];

async function Results({ params }: { params: ScreenParams }) {
  const [universe, snap, flows, { latest: volume }] = await Promise.all([getUniverse(), getTechnicals(), getInstFlows().catch(() => null), getVolumeView()]);
  if (!universe.length || !snap) return <Preparing what="screener" />;
  const rows = screen(universe, snap.rows, flows?.bySymbol ?? null, params);
  const rule = params.rule ? readRule(params.rule) : null;
  const fromRule = rule?.ok ? rule.fields.flatMap((f) => (f.column as ColumnId | undefined) ?? []) : [];
  const used = [...fromRule, ...Object.keys(params).filter((k) => k === "stage" || k === "outlook" || (FILTER_BY_NAME.has(k) && isActive(FILTER_BY_NAME.get(k)!, params[k]))).flatMap((k) => COLUMN_FOR[k] ?? [])];
  const columns = [...new Set<ColumnId>(["sp", "st", "p", "d", ...used, ...USUAL])].slice(0, Math.max(USUAL.length, 4 + used.length));
  const sortBy: NumKey = used.includes("ey") ? "ey" : "st";
  const matched = new Set(rows.map((r) => r.entry.symbol)), lit = [...universe].sort((a, b) => (b.fundamentals?.marketCap ?? 0) - (a.fundamentals?.marketCap ?? 0)).map((r) => (matched.has(r.entry.symbol) ? "1" : "0")).join("");
  return (
    <>
      {rule && !rule.ok && <p className="mb-3 text-sm text-warning">The rule in this link could not be read, so it was left out. {rule.error}</p>}
      <Sieve lit={lit} />
      <h2 className="mb-3 text-sm t-mid">
        <span className="text-2xl font-semibold tabular-nums text-fg">{rows.length}</span> of {universe.length} stocks match
      </h2>
      <Refine next={nextFor(universe, rows, snap.rows, flows?.bySymbol ?? null, params)} total={rows.length} />
      <ScanTable
        key={columns.join()}
        rows={rows.map((r) => toScanRow(r, snap.rows[r.entry.symbol] ?? null, scansFor(r, snap, volume), volume[r.entry.symbol]))}
        columns={columns}
        sortBy={sortBy}
        filters={false}
        filename="bazaardots-scan"
        empty="No stocks match all of these. Loosen or remove a filter."
      />
      <p className="mt-3 t-caption">Prices up to {asOfLabel(snap.asOf)}. Company figures are the latest reported.</p>
    </>
  );
}
