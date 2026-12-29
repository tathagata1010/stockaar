import { Suspense } from "react";
import Link from "next/link";
import { getRecentGuidance, type GuidanceFeedRow } from "@/lib/guidance";
import { getOutlooks } from "@/lib/outlook";
import { OUTLOOKS } from "@/lib/outlook-view";
import { StockLogo } from "@/components/StockLogo";
import { ColumnSwarm } from "@/components/anim/ColumnSwarm";
import { StatTile } from "@/components/ui/Visuals";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";
import { MoreItems } from "@/components/ui/More";
import { PageFooter } from "@/components/PageFooter";
import { InPageSearch } from "@/components/InPageSearch";
import { EmptySearchResult } from "@/components/empty/EmptySearchResult";
import { LiveGuidancePing } from "@/components/guidance/LiveGuidancePing";
import { FileText, TrendingUp, TrendingDown, Minus, Shuffle, ExternalLink, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 120;

export const metadata = preview({
  title: "Management Guidance Tracker: What Indian Companies Expect",
  description:
    "What Indian companies told investors to expect, quoted word for word from their call transcripts and presentations. See whose management is upbeat and whose is cautious.",
  alternates: { canonical: "/guidance" },
  keywords: [
    "concall guidance India",
    "investor presentation tracker",
    "management guidance NSE",
    "BSE earnings call transcript",
    "stock guidance India",
  ],
});

type Direction = "up" | "down" | "flat" | "mixed";
const ALL_DIRECTIONS: Direction[] = ["up", "down", "flat", "mixed"];

const DIR_META: Record<Direction, { label: string; short: string; icon: typeof TrendingUp; tone: string }> = {
  up:    { label: "Guidance up",    short: "Up",    icon: TrendingUp,   tone: "chip chip-accent" },
  down:  { label: "Guidance down",  short: "Down",  icon: TrendingDown, tone: "chip chip-danger" },
  flat:  { label: "Flat",           short: "Flat",  icon: Minus,        tone: "chip" },
  mixed: { label: "Mixed",          short: "Mixed", icon: Shuffle,      tone: "chip chip-warning" },
};

const CATEGORY_LABEL: Record<string, string> = {
  concall_transcript: "Concall transcript",
  investor_presentation: "Investor presentation",
  business_update: "Business update",
  press_release: "Press release",
};

type StockGroup = {
  symbol: string;
  companyName: string | null;
  signals: GuidanceFeedRow[];
  latestFiledAt: string;
  dominantDirection: Direction;
  counts: Record<Direction, number>;
};

/** How many companies sound upbeat or careful, each a link to the list. */
async function OutlookSummary() {
  const outlooks = Object.entries(await getOutlooks()), all = outlooks.map(([, o]) => o), order = [...OUTLOOKS].reverse(), ink = [["warn", 1], ["soft", 1], ["d1", 0.5], ["d1", 1]] as const;
  if (!all.length) return null;
  return (
    <section className="mb-10">
      <p className="text-lg">We read the latest call or presentation of <b>{all.length}</b> companies. This is how their management sounded.</p>
      <div className="card mt-4 p-4 sm:p-5"><ColumnSwarm hash="#outlook" className="h-[230px]" columns={order.map((o, k) => ({ label: o.label, ink: ink[k][0], a: ink[k][1] }))} rows={outlooks.map(([s, x]) => ({ s, n: SYMBOL_META_BY_SYMBOL[s]?.name ?? s, k: order.findIndex((o) => o.value === x.view) }))} /></div>
      <ul className="swipe mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 max-sm:[&>*]:!basis-[62%]">
        {OUTLOOKS.map((o) => <li key={o.value}><StatTile href={`/screener?outlook=${o.value}`} value={all.filter((x) => x.view === o.value).length} label={o.label} note={o.means} className="h-full" /></li>)}
      </ul>
      <p className="mt-2 t-caption">A confident tone is not a result. <Link href="/concalls" className="underline underline-offset-4">See every call in three lines</Link>, or open a stock for the exact words.</p>
    </section>
  );
}

export default async function GuidancePage(props: { searchParams: Promise<{ dir?: string; q?: string }> }) {
  const searchParams = await props.searchParams;
  const dirParam = (searchParams.dir ?? "").toLowerCase();
  const direction = (ALL_DIRECTIONS as string[]).includes(dirParam) ? (dirParam as Direction) : undefined;
  const query = (searchParams.q ?? "").trim();

  return (
    <main>
      <LiveGuidancePing />
      <header className="page-head">
        <h1 className="t-hero">Management guidance</h1>
        <p className="mt-1 text-sm t-mid">What companies told investors to expect, quoted from their own filings and calls.</p>
      </header>

      <Suspense fallback={<div className="mb-10 h-40 rounded-lg shimmer" />}><OutlookSummary /></Suspense>

      <h2 className="mb-3 t-h2">Latest statements</h2>
      <div className="mb-4 max-w-xl">
        <InPageSearch
          placeholder="Filter by company, symbol, metric or quoted phrase…"
          hint="Tip: try “margin”, “capex”, or a ticker like RELIANCE."
        />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <FilterChip href={hrefWithQuery({ dir: undefined, q: query })} active={!direction} label="All" />
        {ALL_DIRECTIONS.map((d) => (
          <FilterChip
            key={d}
            href={hrefWithQuery({ dir: d, q: query })}
            active={direction === d}
            label={DIR_META[d].label}
          />
        ))}
      </div>

      <Suspense fallback={<Skeleton />} key={`${direction ?? ""}|${query}`}>
        <Feed direction={direction} query={query} />
      </Suspense>

      <div className="mt-8">
        <p className="mb-3 t-caption t-muted">
          AI picked these lines out of company filings. Check the linked document before relying on one.
        </p>
      </div>
      <PageFooter page="guidance" />
    </main>
  );
}

function hrefWithQuery({ dir, q }: { dir?: Direction; q?: string }): string {
  const params = new URLSearchParams();
  if (dir) params.set("dir", dir);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/guidance?${qs}` : "/guidance";
}

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return <Link href={href} aria-current={active ? "true" : undefined} className="pill">{label}</Link>;
}

async function Feed({ direction, query }: { direction?: Direction; query: string }) {
  // Pull a wide window so we get at least ~50 distinct stocks even after dir filter.
  const rows = await getRecentGuidance({ limit: 600, direction });
  const filtered = filterRows(rows, query);

  if (rows.length === 0) {
    return (
      <div className="card p-10 text-center">
        <FileText className="mx-auto mb-3 h-8 w-8 t-muted" />
        <p className="text-sm font-medium text-fg">Nothing new yet</p>
        <p className="mt-1 t-caption t-muted">
          They appear a few hours after companies file their next call transcripts.
        </p>
      </div>
    );
  }

  if (filtered.length === 0) {
    return <EmptySearchResult query={query} noun="signals" suggestions={["RELIANCE", "INFY", "HDFCBANK"]} />;
  }

  const stocks = groupBySymbol(filtered);

  return (
    <>
      <p className="mb-3 t-caption t-muted t-num">
        Showing <span className="font-semibold text-fg">{stocks.length}</span> companies · <span className="font-semibold text-fg">{filtered.length}</span> statements
        {direction && <> · {DIR_META[direction].label}</>}
        {query && <> · matching <span className="font-semibold text-fg">&ldquo;{query}&rdquo;</span></>}
      </p>
      <MoreItems first={4} className="grid items-start gap-4 lg:grid-cols-2">
        {stocks.map((s) => (
          <li key={s.symbol} className="min-w-0">
            <StockCard group={s} query={query} />
          </li>
        ))}
      </MoreItems>
    </>
  );
}

function groupBySymbol(rows: GuidanceFeedRow[]): StockGroup[] {
  const map = new Map<string, StockGroup>();
  for (const r of rows) {
    let g = map.get(r.symbol);
    if (!g) {
      g = {
        symbol: r.symbol,
        companyName: r.filing?.company_name ?? null,
        signals: [],
        latestFiledAt: r.filed_at,
        dominantDirection: r.direction,
        counts: { up: 0, down: 0, flat: 0, mixed: 0 },
      };
      map.set(r.symbol, g);
    }
    g.signals.push(r);
    g.counts[r.direction]++;
    if (!g.companyName && r.filing?.company_name) g.companyName = r.filing.company_name;
    if (r.filed_at > g.latestFiledAt) g.latestFiledAt = r.filed_at;
  }
  for (const g of map.values()) g.dominantDirection = resolveDominant(g.counts);
  return [...map.values()].sort((a, b) => (a.latestFiledAt > b.latestFiledAt ? -1 : 1));
}

function resolveDominant(counts: Record<Direction, number>): Direction {
  const upDown = counts.up > 0 && counts.down > 0;
  if (upDown) return "mixed";
  if (counts.up >= counts.down && counts.up >= counts.flat && counts.up > 0) return "up";
  if (counts.down >= counts.flat && counts.down > 0) return "down";
  if (counts.mixed > 0) return "mixed";
  return "flat";
}

function filterRows(rows: GuidanceFeedRow[], query: string): GuidanceFeedRow[] {
  if (!query) return rows;
  const needle = query.toLowerCase();
  return rows.filter((r) => {
    if (r.symbol.toLowerCase().includes(needle)) return true;
    if (r.metric.toLowerCase().includes(needle)) return true;
    if (r.quote.toLowerCase().includes(needle)) return true;
    if (r.value_text && r.value_text.toLowerCase().includes(needle)) return true;
    if (r.timeframe && r.timeframe.toLowerCase().includes(needle)) return true;
    if (r.filing?.company_name && r.filing.company_name.toLowerCase().includes(needle)) return true;
    if (r.filing?.headline && r.filing.headline.toLowerCase().includes(needle)) return true;
    return false;
  });
}

/** Statements shown before "more from this company". */
const SHOWN = 2;
/** Longer than this is a sentence, which the quote already says. */
const LABEL = 32;

function StockCard({ group, query }: { group: StockGroup; query: string }) {
  const meta = DIR_META[group.dominantDirection];
  const Icon = meta.icon;
  const breakdown = (["up", "down", "flat", "mixed"] as Direction[])
    .filter((d) => group.counts[d] > 0)
    .map((d) => `${group.counts[d]} ${DIR_META[d].short.toLowerCase()}`)
    .join(" · ");

  return (
    <article className="card p-4 sm:p-5">
      <div className="relative flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StockLogo symbol={group.symbol} size="xs" />
          <Link
            href={`/stock/${group.symbol}`}
            className="text-base font-semibold tracking-tight text-fg hover:text-brand"
          >
            {highlight(group.symbol, query)}
          </Link>
          {group.companyName && (
            <span className="truncate text-xs t-muted">· {highlight(group.companyName, query)}</span>
          )}
          <span className={cn("ml-auto", meta.tone)}>
            <Icon className="h-3 w-3" />
            {meta.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 t-caption t-muted">
          <span className="t-num font-semibold text-fg">{group.signals.length} statement{group.signals.length === 1 ? "" : "s"}</span>
          {breakdown && <span>· {breakdown}</span>}
          <span className="ml-auto inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            latest {relative(group.latestFiledAt)}
          </span>
        </div>

        <ol className="divide-y divide-hairline">
          {group.signals.slice(0, SHOWN).map((s) => <SignalLine key={s.id} row={s} query={query} />)}
        </ol>
        {group.signals.length > SHOWN && (
          <details className="group/more">
            <summary className="cursor-pointer text-sm font-medium underline-offset-4 hover:underline group-open/more:hidden">{group.signals.length - SHOWN} more from this company</summary>
            <ol className="divide-y divide-hairline">{group.signals.slice(SHOWN).map((s) => <SignalLine key={s.id} row={s} query={query} />)}</ol>
          </details>
        )}
      </div>
    </article>
  );
}

function SignalLine({ row, query }: { row: GuidanceFeedRow; query: string }) {
  const meta = DIR_META[row.direction];
  const Icon = meta.icon;
  const category = row.filing?.category ? CATEGORY_LABEL[row.filing.category] ?? row.filing.category : "Filing";
  return (
    <li className="py-3 text-sm">
      <div className="flex items-start gap-2.5">
        <Icon aria-label={meta.label} className={cn("mt-0.5 h-4 w-4 shrink-0", row.direction === "up" ? "text-accent" : row.direction === "down" ? "text-danger" : "t-muted")} />
        <blockquote className="leading-relaxed">&ldquo;{highlight(row.quote, query)}&rdquo;</blockquote>
      </div>
      <div className="ml-[26px] mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
        {row.metric.toLowerCase() !== "other" && <Chip>{capital(row.metric)}</Chip>}
        {[row.value_text, row.timeframe].map((t) => t && t.length <= LABEL && <Chip key={t}>{t}</Chip>)}
        <Chip muted>{category}</Chip>
        <span className="ml-auto inline-flex items-center gap-1 t-muted">
          <Clock className="h-3 w-3" />
          {relative(row.filed_at)}
        </span>
        {row.filing?.pdf_url && (
          <a
            href={row.filing.pdf_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-4 t-mid hover:text-fg"
          >
            Source <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </li>
  );
}

function highlight(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const needle = query.toLowerCase();
  const lower = text.toLowerCase();
  const idx = lower.indexOf(needle);
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded-sm bg-mark/25 px-0.5 text-fg">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

function Chip({ children }: { children: React.ReactNode; muted?: boolean }) {
  return <span className="chip">{children}</span>;
}

function Skeleton() {
  return (
    <ul className="space-y-4">
      {[...Array(6)].map((_, i) => (
        <li key={i} className="h-40 rounded-lg shimmer">
        </li>
      ))}
    </ul>
  );
}

function capital(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function relative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
