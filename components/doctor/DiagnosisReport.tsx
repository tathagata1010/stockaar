"use client";

import { TrendingUp, TrendingDown } from "lucide-react";
import { cn, formatINR, formatPct, formatCompactINR } from "@/lib/utils";
import { StockLogo } from "@/components/StockLogo";
import type { Sector } from "@/lib/nse-symbols";
import type { Diagnosis } from "@/lib/doctor/schema";
import type { AnalysisSummary } from "@/lib/doctor/portfolio";
import { HealthScoreGauge } from "./HealthScoreGauge";
import { RedFlagCard } from "./RedFlagCard";

type Props = {
  diagnosis: Diagnosis;
  analysis: AnalysisSummary;
  source: "llm" | "cache" | "fallback";
};

export function DiagnosisReport({ diagnosis, analysis, source }: Props) {
  const unpricedRows = analysis.rows.filter((r) => r.priceMissing);
  return (
    <div className="space-y-4">
      {unpricedRows.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          We have no price for {unpricedRows.map((r) => r.symbol).join(", ")}, so {unpricedRows.length === 1 ? "it is" : "they are"} left out of the totals and the checks below.
        </div>
      )}
      <section className="card p-5">
        <div className="grid gap-6 sm:grid-cols-[180px_1fr] sm:items-center">
          <HealthScoreGauge score={diagnosis.health_score} />
          <div>
            <h2 className="t-h2">In short</h2>
            <p className="mt-2 text-lg leading-relaxed">{diagnosis.doctors_note}</p>
            {source === "fallback" && (
              <p className="mt-3 text-xs text-warning">
                Written from fixed rules. The longer written review is not available right now.
              </p>
            )}
            {source === "cache" && (
              <p className="mt-3 text-xs text-muted">From your last check of the same holdings, under six hours ago.</p>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Invested" value={formatCompactINR(analysis.invested)} />
        <SummaryCard label="Worth now" value={formatCompactINR(analysis.current)} />
        <SummaryCard
          label="Profit or loss"
          value={`${analysis.pl >= 0 ? "+" : ""}${formatCompactINR(analysis.pl)}`}
          sub={formatPct(analysis.plPct)}
          tone={analysis.pl >= 0 ? "accent" : "danger"}
          icon={analysis.pl >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
        />
      </section>

      {diagnosis.red_flags.length > 0 && (
        <section>
          <h2 className="mb-3 mt-6 t-h2">Things to look at ({diagnosis.red_flags.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {diagnosis.red_flags.map((f, i) => (
              <RedFlagCard key={i} flag={f} />
            ))}
          </div>
        </section>
      )}

      {diagnosis.sector_tilt && (
        <section className="card p-4 sm:p-5">
          <h3 className="t-h3">Your sectors</h3>
          <p className="mt-0.5 text-sm t-mid">{diagnosis.sector_tilt.dominant} is your largest, at {diagnosis.sector_tilt.pct.toFixed(1)}%. That is {Math.abs(diagnosis.sector_tilt.vs_nifty_pct).toFixed(1)} points {diagnosis.sector_tilt.vs_nifty_pct >= 0 ? "more" : "less"} than its share of the Nifty 50.</p>
          <ul className="mt-4 space-y-2.5">
            {analysis.sectorBreakdown.map((s) => (
              <li key={s.sector}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{s.sector}</span>
                  <span className="tabular-nums text-muted">
                    {s.pct.toFixed(1)}% · {formatCompactINR(s.value)}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-bg-2">
                  <div
                    className={cn("bar-in h-full rounded-full", s.pct > 40 ? "bg-warning" : "bg-d1")}
                    style={{ width: `${Math.min(s.pct, 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="card overflow-x-auto">
        <table className="data-table">
          <thead><tr><th scope="col">Holding</th><th scope="col">Shares</th><th scope="col">You paid</th><th scope="col">Price now</th><th scope="col">Worth now</th><th scope="col">Profit or loss</th><th scope="col">Share of your money</th></tr></thead>
          <tbody>
            {analysis.rows.map((r) => (
              <tr key={r.symbol}>
                <td><span className="flex items-center gap-2.5"><StockLogo symbol={r.symbol} sector={r.sector as Sector} size="xs" animated={false} /><span><span className="block font-medium">{r.symbol}</span><span className="block t-caption">{r.sector}</span></span></span></td>
                <td>{r.qty}</td>
                <td className="t-mid">{formatINR(r.avg)}</td>
                {r.priceMissing ? <td colSpan={4} className="t-muted">No price, so left out of the totals</td> : (
                  <>
                    <td>{r.currentPrice ? formatINR(r.currentPrice) : "—"}</td>
                    <td className="font-medium">{formatCompactINR(r.currentValue)}</td>
                    <td className={r.pl >= 0 ? "text-accent" : "text-danger"}>{r.pl >= 0 ? "+" : ""}{formatCompactINR(r.pl)} <span className="opacity-80">({formatPct(r.plPct)})</span></td>
                    <td><span className="flex items-center justify-end gap-2"><span aria-hidden className="h-2 w-16 shrink-0 rounded-full bg-bg-2"><span className={cn("bar-in block h-full rounded-full", r.conc > 25 ? "bg-warning" : "bg-d1")} style={{ width: `${Math.min(100, r.conc)}%` }} /></span>{r.conc.toFixed(1)}%</span></td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReportSection title="Company by company" count={diagnosis.quality_issues.length}>
        <ul className="space-y-3">
          {diagnosis.quality_issues.map((q, i) => (
            <li key={i} className="rounded-lg bg-bg-2 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span>{q.symbol}</span>
                <span className="text-muted">·</span>
                <span>{q.issue}</span>
              </div>
              <p className="mt-1 text-sm t-mid">{q.evidence}</p>
            </li>
          ))}
        </ul>
      </ReportSection>

      <ReportSection
        title="Ideas to think over"
        count={diagnosis.rebalance_suggestions.length}
      >
        <ul className="space-y-3">
          {diagnosis.rebalance_suggestions.map((r, i) => (
            <li key={i} className="rounded-lg bg-bg-2 p-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                {r.symbol && <span>{r.symbol}</span>}
                <span>{r.action}</span>
              </div>
              <p className="mt-1 text-sm t-mid">{r.rationale}</p>
            </li>
          ))}
        </ul>
      </ReportSection>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  tone,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "accent" | "danger";
  icon?: React.ReactNode;
}) {
  const color = tone === "accent" ? "text-accent" : tone === "danger" ? "text-danger" : "text-fg";
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <div className="text-[11px] text-muted">{label}</div>
        {icon && (
          <span
            className={cn(
              "flex h-7 w-7 items-center justify-center rounded-lg ring-1",
              tone === "accent" ? "bg-accent/15 text-accent ring-accent/30" : "bg-danger/15 text-danger ring-danger/30",
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className={cn("num-display mt-2 text-2xl font-bold tabular-nums", color)}>{value}</div>
      {sub && <div className={cn("text-xs font-semibold tabular-nums", color)}>{sub}</div>}
    </div>
  );
}

function ReportSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <section className="card p-4 sm:p-5">
      <h3 className="mb-3 t-h3">
        {title} <span className="text-muted">({count})</span>
      </h3>
      {children}
    </section>
  );
}
