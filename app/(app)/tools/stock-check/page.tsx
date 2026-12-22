import Link from "next/link";
import { Suspense } from "react";
import { getUniverse, type UniverseRow } from "@/lib/universe";
import { StockLogo } from "@/components/StockLogo";
import { Delta } from "@/components/ui/StockCells";
import { PageFooter } from "@/components/PageFooter";
import { Preparing } from "@/components/scans/Preparing";
import { SymbolPicker } from "@/components/SymbolPicker";
import { cn, formatINR, formatPct, formatCompactINR } from "@/lib/utils";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export const metadata = {
  title: "Stock Check: Fundamentals at a Glance",
  description: "Check any NSE stock's valuation, growth, quality and momentum scores on one page.",
  alternates: { canonical: "/tools/stock-check" },
};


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

// SEBI-safe verdict vocabulary. These describe the underlying data tilt, not
// an action. We never emit BUY/SELL/HOLD directly.
type Verdict = "STRONG POSITIVE" | "POSITIVE" | "NEUTRAL" | "CAUTION" | "NEGATIVE";

const VERDICT_STYLE: Record<Verdict, { bg: string; ring: string; text: string }> = {
  "STRONG POSITIVE": { bg: "bg-accent/15", ring: "ring-accent/40", text: "text-accent" },
  "POSITIVE":        { bg: "bg-accent/10", ring: "ring-accent/30", text: "text-accent" },
  "NEUTRAL":         { bg: "bg-brand/10",  ring: "ring-brand/30",  text: "text-brand"  },
  "CAUTION":         { bg: "bg-warning/10",ring: "ring-warning/40",text: "text-warning"},
  "NEGATIVE":        { bg: "bg-danger/15", ring: "ring-danger/40", text: "text-danger" },
};

function computeVerdict(score: number, momentum: number): Verdict {
  if (score >= 75 && momentum >= 60) return "STRONG POSITIVE";
  if (score >= 65) return "POSITIVE";
  if (score >= 50) return "NEUTRAL";
  if (score >= 40) return "CAUTION";
  return "NEGATIVE";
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
        <section className="text-sm t-muted">
          <p>Pick a stock to see its scores.</p>
        </section>
      ) : (
        <Suspense fallback={<VerdictSkeleton />}>
          <VerdictBlock symbol={symbol} />
        </Suspense>
      )}

      <PageFooter kind="market" page="stock-check" />
    </AppShell>
  );
}

async function VerdictBlock({ symbol }: { symbol: string }) {
  const universe = await getUniverse();
  if (!universe.length) return <Preparing what="scores" />;
  const row = universe.find((r) => r.entry.symbol === symbol);

  if (!row) {
    return (
      <section className="surface mt-8 p-10 text-center t-body t-muted">
        {symbol} is not one of the stocks covered here. Pick another from the search box.
      </section>
    );
  }
  if (!row.scorecard) {
    return (
      <section className="surface mt-8 p-10 text-center t-body t-muted">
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <StockLogo symbol={row.entry.symbol} size="md" />
          <div>
            <h2 className="t-h2"><Link href={`/stock/${row.entry.symbol}`} className="hover:underline">{row.entry.name}</Link></h2>
            <p className="text-sm tabular-nums t-mid">{row.quote ? formatINR(row.quote.lastPrice) : "—"} <Delta value={row.quote?.changePct} /></p>
          </div>
        </div>
        <p className="text-sm t-mid"><span className="text-2xl font-semibold tabular-nums text-fg">{composite}</span> out of 100 overall</p>
      </div>

      <dl className="mt-5 border-t border-border">
        {Object.values(pillars).map((p) => (
          <div key={p.name} className="grid items-center gap-x-6 gap-y-1 border-b border-hairline py-3 text-sm sm:grid-cols-[120px_180px_1fr]">
            <dt className="font-medium">{p.name}</dt>
            <dd className="flex items-center gap-3 tabular-nums">
              <span aria-hidden className="h-1.5 flex-1 bg-border"><span className="block h-full bg-brand" style={{ width: `${p.score}%` }} /></span>
              <span className="w-7 text-right font-semibold">{p.score}</span>
            </dd>
            <dd className="t-muted">{p.notes.join(" · ") || "No notable figures"}</dd>
          </div>
        ))}
      </dl>

      <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}><dt className="t-label">{label}</dt><dd className="mt-0.5 text-sm font-medium tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <p className="mt-8 max-w-2xl text-sm t-muted">Scores are calculated by fixed rules from public figures. They describe the past and are not a recommendation.</p>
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
