import { Suspense } from "react";
import Link from "next/link";
import {
  Award, Users, Activity, Calendar, GitCompare, TrendingUp, MessageCircle, FileText } from "lucide-react";
import { getQuote } from "@/lib/upstox";
import { getFundamentals, type Fundamentals } from "@/lib/fundamentals";
import { fetchCorporateActions } from "@/lib/events";
import { buildScorecard } from "@/lib/scorecard";
import { getPeers } from "@/lib/peers";
import { AIBriefTeaser } from "@/components/stock/AIBriefLoader";
import { changesOf, getConcalls } from "@/lib/concalls";
import { getOutlooks } from "@/lib/outlook";
import { OUTLOOKS } from "@/lib/outlook-view";
import { StockLogo } from "@/components/StockLogo";
import { cn, formatCompactINR, formatINR } from "@/lib/utils";
import type { Sector } from "@/lib/nse-symbols";

type Props = {
  symbol: string;
  exchange: "NSE" | "BSE";
  sector: Sector;
};

export function StockRightRail({ symbol, exchange, sector }: Props) {
  return (
    <div className="space-y-3">
      <Suspense fallback={<CardSkeleton h={200} />}>
        <ScoreAnalystCard symbol={symbol} exchange={exchange} />
      </Suspense>
      <Suspense fallback={<CardSkeleton h={160} />}>
        <RangeAndActionCard symbol={symbol} exchange={exchange} />
      </Suspense>
      <Suspense fallback={<CardSkeleton h={120} />}>
        <CallCard symbol={symbol} />
      </Suspense>
      <AIBriefTeaser symbol={symbol} exchange={exchange} />
      <Suspense fallback={<CardSkeleton h={200} />}>
        <PeersCard symbol={symbol} sector={sector} />
      </Suspense>
    </div>
  );
}

/* ------------------------------- Shared shell ------------------------------ */

function RailCard({
  title,
  icon,
  href,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {href ? <a href={href} className="text-sm font-semibold text-fg hover:underline">{title}</a> : <span className="text-sm font-semibold text-fg">{title}</span>}
        </div>
      </div>
      {children}
    </div>
  );
}

function CardSkeleton({ h }: { h: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h }} />;
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <div className="text-xs text-muted">{children}</div>;
}

/* ------------------------- 1. Scorecard + Analyst ------------------------- */

async function ScoreAnalystCard({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [fundamentals, quote] = await Promise.all([
    getFundamentals(symbol, exchange).catch(() => null),
    getQuote(symbol, exchange).catch(() => null),
  ]);
  const scorecard = fundamentals ? buildScorecard(fundamentals, quote) : null;
  const target = fundamentals?.targetMeanPrice ?? null;
  const price = quote?.lastPrice ?? null;
  const upside = target && price && price > 0 ? ((target - price) / price) * 100 : null;

  const counts = fundamentals?.analystCounts;
  const totalBuy = (counts?.strongBuy ?? 0) + (counts?.buy ?? 0);
  const totalHold = counts?.hold ?? 0;
  const totalSell = (counts?.sell ?? 0) + (counts?.strongSell ?? 0);
  const totalAnalysts = totalBuy + totalHold + totalSell;

  return (
    <RailCard title="Scores and analysts" icon={<Award className="h-3.5 w-3.5" />} href="#scorecard">
      {scorecard ? (
        <div className="flex items-center gap-3">
          <ScoreDial value={scorecard.composite} />
          <div className="min-w-0 flex-1 space-y-1">
            {Object.values(scorecard.pillars).map((p) => (
              <PillarBar key={p.name} name={p.name} score={p.score} />
            ))}
          </div>
        </div>
      ) : (
        <EmptyLine>Scorecard unavailable.</EmptyLine>
      )}

      <div className="my-2.5 h-px bg-border/60" />

      {totalAnalysts > 0 ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-muted">
            <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {totalAnalysts} analysts</span>
            {upside != null && (
              <span className={cn("font-semibold tabular-nums", upside >= 0 ? "text-accent" : "text-danger")}>
                {upside >= 0 ? "+" : ""}{upside.toFixed(1)}% target
              </span>
            )}
          </div>
          <ConsensusBar buy={totalBuy} hold={totalHold} sell={totalSell} />
        </div>
      ) : (
        <EmptyLine>No analyst coverage yet.</EmptyLine>
      )}
    </RailCard>
  );
}

function ScoreDial({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  const tone = value >= 35 ? "text-d1" : "text-warning";
  return (
    <div className="relative shrink-0">
      <svg width="60" height="60" viewBox="0 0 60 60">
        <circle cx="30" cy="30" r={r} stroke="currentColor" className="text-border" strokeWidth="5" fill="none" />
        <circle
          cx="30" cy="30" r={r}
          stroke="currentColor" className={tone} strokeWidth="5" fill="none"
          strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={c / 4} strokeLinecap="round"
          transform="rotate(-90 30 30)"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums">
        {value}
      </div>
    </div>
  );
}

function PillarBar({ name, score }: { name: string; score: number }) {
  const tone = score >= 35 ? "bg-d1" : "bg-warning";
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-[68px] text-[11px] text-muted">{name}</span>
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-border/60">
        <div className={cn("bar-in h-full rounded-full", tone)} style={{ width: `${score}%` }} />
      </div>
      <span className="w-5 text-right text-[11px] font-semibold tabular-nums text-muted">{score}</span>
    </div>
  );
}

function ConsensusBar({ buy, hold, sell }: { buy: number; hold: number; sell: number }) {
  const total = buy + hold + sell || 1;
  return (
    <>
      <div className="bar-in flex h-2 overflow-hidden rounded-full bg-border/60">
        {buy > 0 && <div className="bg-d1" style={{ width: `${(buy / total) * 100}%` }} />}
        {hold > 0 && <div className="bg-border-strong" style={{ width: `${(hold / total) * 100}%` }} />}
        {sell > 0 && <div className="bg-d2" style={{ width: `${(sell / total) * 100}%` }} />}
      </div>
      <div className="flex justify-between text-[11px] tabular-nums">
        <span>Positive {buy}</span>
        <span className="text-muted">Neutral {hold}</span>
        <span>Cautious {sell}</span>
      </div>
    </>
  );
}

/* -------------------- 2. 52W Range + Next Corp Action -------------------- */

async function RangeAndActionCard({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const actions = await fetchCorporateActions(symbol, exchange).catch(() => ({ dividends: [], splits: [], updatedAt: 0 }));

  const now = Date.now();
  const upcomingDiv = actions.dividends
    .filter((d) => d.date >= now)
    .sort((a, b) => a.date - b.date)[0];
  const upcomingSplit = actions.splits
    .filter((s) => s.date >= now)
    .sort((a, b) => a.date - b.date)[0];
  const lastDiv = actions.dividends
    .filter((d) => d.date < now)
    .sort((a, b) => b.date - a.date)[0];

  return (
    <RailCard title="Dividends and splits" icon={<Activity className="h-3.5 w-3.5" />} href="#corporate-actions">
      <div className="flex items-center gap-1.5 text-[11px] text-muted">
        <Calendar className="h-3 w-3" />
        {upcomingDiv || upcomingSplit ? "Coming up" : "Latest dividend"}
      </div>
      <div className="mt-1 text-xs">
        {upcomingDiv ? (
          <div className="flex items-center justify-between">
            <span className="text-fg">Dividend {formatINR(upcomingDiv.amount)}</span>
            <span className="tabular-nums text-muted">{formatDate(upcomingDiv.date)}</span>
          </div>
        ) : upcomingSplit ? (
          <div className="flex items-center justify-between">
            <span className="text-fg">Split {upcomingSplit.numerator}:{upcomingSplit.denominator}</span>
            <span className="tabular-nums text-muted">{formatDate(upcomingSplit.date)}</span>
          </div>
        ) : lastDiv ? (
          <div className="flex items-center justify-between">
            <span className="text-muted">{formatINR(lastDiv.amount)}</span>
            <span className="tabular-nums text-muted">{formatDate(lastDiv.date)}</span>
          </div>
        ) : (
          <EmptyLine>No recent actions.</EmptyLine>
        )}
      </div>
    </RailCard>
  );
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}

/* --------------------------- 3. Latest earnings call --------------------------- */

async function CallCard({ symbol }: { symbol: string }) {
  const [calls, outlooks] = await Promise.all([getConcalls(), getOutlooks().catch(() => null)]);
  const call = calls[symbol];
  if (!call) return null;
  const outlook = outlooks?.[symbol], view = outlook && OUTLOOKS.find((o) => o.value === outlook.view);
  const { raised, cut } = changesOf(call);
  const points = [...call.headline, ...call.results].slice(0, 2);
  return (
    <RailCard title={call.kind === "call" ? "Latest earnings call" : "Latest results presentation"} icon={<MessageCircle className="h-3.5 w-3.5" />} href="#outlook">
      <p className="text-xs t-muted">{formatDate(Date.parse(call.at))}{view ? ` · Management sounded ${view.label.toLowerCase()}` : ""}</p>
      <ul className="mt-2 space-y-1.5">
        {points.map((x) => <li key={x.text} className="text-xs leading-snug t-mid">{x.text}</li>)}
      </ul>
      {raised + cut > 0 && <p className="mt-2 text-xs font-medium">{[raised && `${raised} target${raised > 1 ? "s" : ""} raised`, cut && `${cut} cut`].filter(Boolean).join(", ")}</p>}
      <a href="#outlook" className="mt-2 inline-block text-xs underline underline-offset-4">Read it with the exact words</a>
    </RailCard>
  );
}

/* ------------------------------ 5. Peer snapshot ------------------------------ */

async function PeersCard({ symbol, sector }: { symbol: string; sector: Sector }) {
  const peers = await getPeers(symbol, sector, 3).catch(() => []);
  return (
    <RailCard title="Same-industry peers" icon={<GitCompare className="h-3.5 w-3.5" />} href="#peers">
      {peers.length > 0 ? (
        <ul className="space-y-1.5">
          {peers.map((row) => {
            const q = row.quote;
            const chg = q?.changePct ?? null;
            const up = chg != null && chg >= 0;
            return (
              <li key={row.entry.symbol}>
                <Link
                  href={`/stock/${row.entry.symbol}`}
                  className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-card/70"
                >
                  <StockLogo symbol={row.entry.symbol} sector={row.entry.sector} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-fg">{row.entry.symbol}</div>
                    <div className="truncate text-[11px] text-muted">{formatCompactINR(row.fundamentals?.marketCap ?? 0)}</div>
                  </div>
                  {q ? (
                    <div className="text-right">
                      <div className="text-xs font-semibold tabular-nums text-fg">{formatINR(q.lastPrice)}</div>
                      {chg != null && (
                        <div className={cn("text-[11px] font-semibold tabular-nums", up ? "text-accent" : "text-danger")}>
                          {up ? "+" : ""}{chg.toFixed(2)}%
                        </div>
                      )}
                    </div>
                  ) : (
                    <TrendingUp className="h-3 w-3 text-muted" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyLine>No peers found.</EmptyLine>
      )}
    </RailCard>
  );
}
