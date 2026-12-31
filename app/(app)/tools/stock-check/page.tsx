import Link from "next/link";
import { Suspense } from "react";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { SymbolPicker } from "@/components/SymbolPicker";
import { formatINR, formatCompactINR } from "@/lib/utils";
import { Panel } from "@/components/ui/Panel";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { AppShell } from "@/components/shell/AppShell";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export const metadata = preview({
  title: "Stock Check: Fundamentals at a Glance",
  description: "Check any NSE stock's valuation, growth, quality and momentum scores on one page.",
  alternates: { canonical: "/tools/stock-check" },
});


function num(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  if (typeof v === "object" && "raw" in (v as Record<string, unknown>)) {
    const r = (v as { raw: unknown }).raw;
    return typeof r === "number" && Number.isFinite(r) ? r : null;
  }
  return null;
}
function fmtNum(v: unknown, digits = 2): string {
  const n = num(v);
  return n === null ? "—" : n.toFixed(digits);
}
function fmtPct(v: unknown, digits = 2): string {
  const n = num(v);
  return n === null ? "—" : `${(n * 100).toFixed(digits)}%`;
}

function riskFromBeta(beta?: number): { label: string; tone: "accent" | "brand" | "warning" | "danger" } {
  if (beta === undefined) return { label: "Unknown", tone: "brand" };
  if (beta < 0.8) return { label: "Low", tone: "accent" };
  if (beta < 1.2) return { label: "Moderate", tone: "brand" };
  if (beta < 1.6) return { label: "High", tone: "warning" };
  return { label: "Very High", tone: "danger" };
}

export default async function ShouldIBuyPage(
  props: {
    searchParams: Promise<{ symbol?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const symbol = (searchParams.symbol ?? "").toUpperCase().trim();

  return (
    <AppShell>
      <section className="page-head">
        <h1 className="t-hero">
          Stock check
        </h1>
        <p className="mt-1 text-sm t-mid">
          Value, growth, quality and momentum scores for one stock, with the reasons behind each.
        </p>
        <div className="mt-6 max-w-xl">
          <SymbolPicker defaultSymbol={symbol} />
        </div>
      </section>

      {!symbol ? (
        <Suspense fallback={<SectionSkeleton h={520} />}><Starters /></Suspense>
      ) : (
        <Suspense fallback={<VerdictSkeleton />}>
          <VerdictBlock symbol={symbol} />
        </Suspense>
      )}

      <PageFooter page="stock-check" />
    </AppShell>
  );
}

const FOUR = [["valuation", "Value"], ["growth", "Growth"], ["quality", "Quality"], ["momentum", "Momentum"]] as const;

/** Eight companies people know, each with the shape of its four scores, so what the page does is plain before anything is picked. */
async function Starters() {
  const by = new Map((await getUniverse()).map((r) => [r.entry.symbol, r.scorecard]));
  return (
    <section>
      <h2 className="t-h3">Every company has its own shape</h2>
      <p className="mt-0.5 text-sm t-mid">Four scores out of 100: value, growth, quality and momentum. Open one for the reasons.</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {["RELIANCE", "HDFCBANK", "TCS", "ITC", "BHARTIARTL", "TITAN", "SUNPHARMA", "TMPV"].flatMap((s, i) => {
          const e = SYMBOL_META_BY_SYMBOL[s], card = by.get(s);
          if (!e) return [];
          const best = card ? Math.max(...FOUR.map(([k]) => card.pillars[k].score)) : 0;
          return [
            <li key={s} className="min-w-0"><Link prefetch={false} href={`/tools/stock-check?symbol=${s}`} className="card card-link flex h-full flex-wrap items-center justify-between gap-3 p-3.5 text-sm font-medium lg:flex-col lg:flex-nowrap lg:items-stretch">
              <span className="flex min-w-[8.75rem] flex-1 items-center gap-3"><StockLogo symbol={s} size="sm" /><span className="line-clamp-2 min-w-0 flex-1 leading-snug">{e.name}</span></span>
              {card && <span className="grid w-[10.75rem] shrink-0 grid-cols-4 gap-1 text-center lg:w-auto">{FOUR.map(([k, label], n) => (
                <span key={k} className="flex flex-col items-center"><span aria-hidden className="flex h-8 w-3 items-end overflow-hidden rounded-sm bg-bg-2"><span className={`col-in block w-full rounded-sm ${card.pillars[k].score === best ? "bg-d1" : "bg-border-strong"}`} style={{ height: `${Math.max(4, card.pillars[k].score)}%`, ["--i" as string]: i + n }} /></span><span className="mt-1 text-mini font-normal leading-none t-muted">{label === "Momentum" ? "Pace" : label}<span className="sr-only"> {card.pillars[k].score}</span></span></span>
              ))}</span>}
            </Link></li>,
          ];
        })}
      </ul>
    </section>
  );
}

async function VerdictBlock({ symbol }: { symbol: string }) {
  const universe = await getUniverse();
  if (!universe.length) return <Preparing what="scores" />;
  const row = universe.find((r) => r.entry.symbol === symbol);

  if (!row) {
    return (
      <section className="card mt-4 p-10 text-center t-body t-muted">
        {symbol} is not one of the stocks covered here. Pick another from the search box.
      </section>
    );
  }
  if (!row.scorecard) {
    return (
      <section className="card mt-4 p-10 text-center t-body t-muted">
        Fundamentals aren&apos;t available for <strong>{row.entry.symbol}</strong> right now. Try again in a few minutes.
      </section>
    );
  }
  return <VerdictView row={row} />;
}

function VerdictSkeleton() {
  return (
    <section className="mt-8 space-y-6">
      <SectionSkeleton h={220} />
      <div className="grid gap-4 md:grid-cols-3">
        <SectionSkeleton h={120} />
        <SectionSkeleton h={120} />
        <SectionSkeleton h={120} />
      </div>
      <SectionSkeleton h={160} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SectionSkeleton h={120} />
        <SectionSkeleton h={120} />
        <SectionSkeleton h={120} />
        <SectionSkeleton h={120} />
      </div>
    </section>
  );
}

function VerdictView({ row }: { row: UniverseRow }) {
  if (!row.scorecard) return null;
  const { composite, pillars } = row.scorecard;
  const f = row.fundamentals;
  const risk = riskFromBeta(f?.beta);
  const stats: [string, string][] = [
    ["Market cap", num(f?.marketCap) !== null ? formatCompactINR(num(f?.marketCap)!) : "—"],
    ["P/E", fmtNum(f?.trailingPE, 1)],
    ["Price to book", fmtNum(f?.priceToBook, 2)],
    ["Dividend yield", fmtPct(f?.dividendYield, 2)],
    ["Return on equity", fmtPct(f?.returnOnEquity, 1)],
    ["Profit margin", fmtPct(f?.profitMargin, 1)],
    ["Debt to equity", fmtNum(f?.debtToEquity, 0)],
    ["Price swings vs market", f?.beta != null ? `${risk.label} (beta ${fmtNum(f.beta, 2)})` : "—"],
  ];
  return (
    <section>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Panel>
          <div className="flex items-center gap-3">
            <StockLogo symbol={row.entry.symbol} size="md" />
            <div className="min-w-0">
              <h2 className="t-h2"><Link href={`/stock/${row.entry.symbol}`} className="hover:underline">{row.entry.name}</Link></h2>
              <p className="text-sm tabular-nums t-mid">{row.quote ? formatINR(row.quote.lastPrice) : "—"} <Delta value={row.quote?.changePct} /></p>
            </div>
          </div>
          <p className="mt-6"><span className="text-5xl font-semibold tabular-nums">{composite}</span> <span className="text-sm t-mid">out of 100 overall</span></p>
          <span aria-hidden className="mt-3 block h-2 rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${composite}%` }} /></span>
        </Panel>
        <Panel title="What makes up the score">
          <dl className="-my-2 divide-y divide-hairline">
            {Object.values(pillars).map((p) => (
              <div key={p.name} className="grid items-center gap-x-6 gap-y-1 py-3 text-sm sm:grid-cols-[110px_170px_1fr]">
                <dt className="font-medium">{p.name}</dt>
                <dd className="flex items-center gap-3 tabular-nums">
                  <span aria-hidden className="h-2 flex-1 rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${p.score}%` }} /></span>
                  <span className="w-7 text-right font-semibold">{p.score}</span>
                </dd>
                <dd className="t-mid">{p.notes.join(", ") || "No notable figures"}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
      <dl className="card mt-4 grid grid-cols-2 gap-x-8 gap-y-4 p-4 sm:p-5 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}><dt className="t-label">{label}</dt><dd className="mt-0.5 text-sm font-medium tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <p className="mt-4 max-w-2xl text-sm t-muted">Scores are calculated by fixed rules from public figures. They describe the past and are not a recommendation.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/stock/${row.entry.symbol}`} className="btn-brand">Open {row.entry.symbol}</Link>
        <Link href={`/scans/match?symbol=${encodeURIComponent(row.entry.symbol)}`} className="btn-ghost">See its scans</Link>
      </div>
    </section>
  );
}

function SectionSkeleton({ h = 256 }: { h?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h }} />;
}
