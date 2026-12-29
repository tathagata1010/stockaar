import Link from "next/link";
import { Suspense, cache } from "react";
import { notFound } from "next/navigation";
import { isMarketOpen } from "@/lib/constants";
import { getQuote } from "@/lib/upstox";
import { getFundamentals, type Fundamentals } from "@/lib/fundamentals";
import { fetchBrokerReports } from "@/lib/trendlyne-brokers";
import { getShareholdingTimeline } from "@/lib/xbrl-shp";
import { fetchCorporateActions } from "@/lib/events";
import { buildScorecard } from "@/lib/scorecard";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { symbolParam } from "@/lib/utils";
import { jsonLdText, preview, siteUrl } from "@/lib/seo";
import { AddStockDetailButton } from "@/components/AddStockDetailButton";
import { PriceChartAdvanced, type ChartMarker } from "@/components/PriceChartAdvanced";
import { ReturnsAgainstNifty } from "@/components/stock/ReturnsAgainstNifty";
import { ScorecardView } from "@/components/ScorecardView";
import { KeyStats } from "@/components/KeyStats";
import { WhyCareToday } from "@/components/WhyCareToday";
import { AIBriefBlock } from "@/components/stock/AIBriefLoader";
import { AnalystRatings } from "@/components/AnalystRatings";
import { Financials } from "@/components/Financials";
import { Shareholding } from "@/components/Shareholding";
import { AboutCompany } from "@/components/AboutCompany";
import { Disclaimer } from "@/components/Disclaimer";
import { StoryRing } from "@/components/film/StoryRing";
import { LiveHeroPrice } from "@/components/LiveHeroPrice";
import { AtAGlance } from "@/components/stock/AtAGlance";
import { Everywhere } from "@/components/stock/Everywhere";
import { NextSteps } from "@/components/NextSteps";
import { SinceLastVisit } from "@/components/stock/SinceLastVisit";
import { FitsYou } from "@/components/you/Touches";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { NewsSection } from "@/components/NewsSection";
import { GoodAndWatch, PassesScans, QuickChecks, StrengthAndTrend } from "@/components/stock/StockInsights";
import { has, BalanceSheet, CashFlow, Ratios, SalesAndProfit } from "@/components/stock/Accounts";
import { CompactHead } from "@/components/stock/CompactHead";
import { Panel } from "@/components/ui/Panel";
import { Parts } from "@/components/ui/Parts";
import { HealthScore } from "@/components/stock/Statements";
import { ManagementOutlook } from "@/components/stock/ManagementOutlook";
import { ConcallSummary } from "@/components/stock/ConcallSummary";
import { ValuationHistory } from "@/components/stock/ValuationHistory";
import { getConcalls } from "@/lib/concalls";
import { resultQuality } from "@/lib/result-quality";
import { PricedIn } from "@/components/stock/PricedIn";
import { healthTests, isLender, withSales } from "@/lib/company-metrics";
import { getDocuments } from "@/lib/guidance";
import { getDocNotes } from "@/lib/doc-notes";
import { getOutlooks } from "@/lib/outlook";
import { getStatements, type YearFigures } from "@/lib/statements";
import { getUniverse } from "@/lib/universe";
import { demergedOn, yearRange } from "@/lib/year-range";
import { SectorPosition, besideWords } from "@/components/stock/SectorPosition";
import { groupWords, industryOf, tableGroup } from "@/lib/peer-group";
import { AnnouncementList } from "@/components/AnnouncementList";
import { KINDS, getAnnouncements } from "@/lib/announcements";
import { HeroMetrics } from "@/components/stock/HeroMetrics";
import { ShareButton } from "@/components/stock/ShareButton";
import { SendRow } from "@/components/share/SendRow";
import { QuickActions } from "@/components/stock/QuickActions";
import { YouHold } from "@/components/holdings/YouHold";
import { Warned } from "@/components/stock/Warned";
import { FuturesCard } from "@/components/stock/FuturesCard";
import { ScanTable } from "@/components/scans/ScanTable";
import { Preparing } from "@/components/scans/Preparing";
import { getScanData } from "@/lib/scan-data";
import { CorporateActions } from "@/components/stock/CorporateActions";
import { StockRightRail } from "@/components/stock/StockRightRail";
import { getPeers } from "@/lib/peers";
import { resultsInWords } from "@/lib/results-in-words";
import { getFiled } from "@/lib/filed-results";
import { segmentView } from "@/lib/segments";
import { accountChecks } from "@/lib/red-flags";
import { compareHref } from "@/lib/compare";
import { getOwners, ownerKey, ownerName, ownerSlug } from "@/lib/owners";
import { getStakes } from "@/lib/stake-changes";
import { IndicesHolding, PriceLevels } from "@/components/stock/PriceLevels";
import { StakeNotes } from "@/components/stock/StakeNotes";
import { NamedOwners } from "@/components/stock/NamedOwners";
import { RawMaterials } from "@/components/stock/RawMaterials";
import { getMaterials, materialsFor } from "@/lib/materials";
import { RedFlags } from "@/components/stock/RedFlags";
import { annualReports } from "@/lib/annual-reports";
import { AnnualReports, LongGrowth, Segments } from "@/components/stock/Segments";
import { ResultsInWords } from "@/components/stock/ResultsInWords";
import { Bell, Building2, ChartColumn, ChartLine, ChartPie, LayoutGrid, ListChecks, MessageSquareQuote, Newspaper, Tag, Users } from "lucide-react";

// Rendered on request, and the same for every visitor: the watchlist button and the AI
// summary fill themselves in from the browser. That lets Vercel's CDN keep the page for
// five minutes (next.config.js), so most visits run no code. Not prebuilt and not ISR: a
// cold render can take long, and on request it still streams to the first visitor.
export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  // Nothing at build time: 750 pages would mean thousands of upstream requests per deploy.
  return [];
}

export async function generateMetadata(props: { params: Promise<{ symbol: string }> }) {
  const params = await props.params;
  const symbol = symbolParam(params.symbol);
  const meta = NSE_SYMBOLS.find((s) => s.symbol === symbol);
  if (!meta) return { title: symbol };
  const known = meta.name === symbol ? symbol : `${meta.name} (${symbol})`;
  const title = `${known} Share Price, Results and Owners`;
  const description = `${known} share price on ${meta.exchange}, with its results, earnings calls in short, who owns it, and what stands out about it, in plain words. Free, no login.`;
  const url = `/stock/${encodeURIComponent(symbol)}`;
  return preview({
    title,
    description,
    alternates: { canonical: url },
    keywords: [
      `${symbol} share price`,
      `${meta.name} share price`,
      `${symbol} stock`,
      `${meta.name} stock analysis`,
      `${symbol} ${meta.exchange}`,
      `${meta.sector} stocks India`,
    ],
  });
}

export default async function StockDetailPage(props: { params: Promise<{ symbol: string }> }) {
  const params = await props.params;
  const symbol = symbolParam(params.symbol);
  const meta = NSE_SYMBOLS.find((s) => s.symbol === symbol);
  if (!meta) notFound();

  const heroShell = (
    <div className="card grid gap-x-10 gap-y-4 p-4 sm:gap-y-5 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <StoryRing symbol={symbol} name={meta.name} line={
            <>
              <h1 className="t-hero max-sm:!text-xl">{meta.name}</h1>
              <p className="truncate text-sm t-muted">
                {symbol} on {meta.exchange} · <Link href={`/sectors/${encodeURIComponent(meta.sector)}`} className="underline-offset-4 hover:underline">{meta.sector}</Link>
                {meta.industry && meta.industry !== meta.sector ? ` · ${meta.industry}` : ""}
              </p>
            </>
          } />
          <span className="self-start sm:hidden"><ShareButton symbol={symbol} name={meta.name} small /></span>
        </div>
        <Suspense fallback={<div className="mt-4 h-12 w-56 rounded shimmer" />}>
          <HeroPrice symbol={symbol} exchange={meta.exchange} name={meta.name} />
        </Suspense>
        <YouHold symbol={symbol} />
        <FitsYou symbol={symbol} />
        <div className="mt-3 flex flex-wrap gap-2 max-sm:[&>*]:flex-1 sm:mt-4">
          <Suspense fallback={<div className="h-9 w-40 rounded shimmer" />}>
            <HeroActions symbol={symbol} exchange={meta.exchange} />
          </Suspense>
          <Link href={`/tools/returns?s=${encodeURIComponent(symbol)}`} className="btn-ghost max-sm:hidden">What if I had invested?</Link>
          <span className="max-sm:hidden"><ShareButton symbol={symbol} name={meta.name} /></span>
        </div>
        <Suspense fallback={null}><Warned symbol={symbol} /></Suspense>
      </div>
      <div className="min-w-0 border-t border-hairline pt-4 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
        <Suspense fallback={<div className="h-44 rounded shimmer" />}>
          <HeroNumbers symbol={symbol} exchange={meta.exchange} />
        </Suspense>
      </div>
    </div>
  );

  const icon = "h-4 w-4";
  const sections: TS[] = [
    { id: "overview", label: "Overview", hint: "Six quick answers", icon: <LayoutGrid className={icon} />, tint: "--t-sky" },
    { id: "price", label: "Price", hint: "Trend, strength and returns", icon: <ChartLine className={icon} />, tint: "--t-clay" },
    { id: "outlook", label: "Management", hint: "What they said, in their words", icon: <MessageSquareQuote className={icon} />, tint: "--t-sea" },
    { id: "financials", label: "Results", hint: "Sales, profit, debt and cash", icon: <ChartColumn className={icon} />, tint: "--t-sun" },
    { id: "checks", label: "Checks", hint: "The rules it passes", icon: <ListChecks className={icon} />, tint: "--t-plum" },
    { id: "value", label: "Value", hint: "What the price expects", icon: <Tag className={icon} />, tint: "--t-sky" },
    { id: "peers", label: "Peers", hint: "Beside its rivals", icon: <Users className={icon} />, tint: "--t-clay" },
    { id: "shareholding", label: "Owners", hint: "Who holds the shares", icon: <ChartPie className={icon} />, tint: "--t-sea" },
    { id: "announcements", label: "News", hint: "Filings and headlines", icon: <Newspaper className={icon} />, tint: "--t-sun" },
    { id: "about", label: "About", hint: "The business and its dividends", icon: <Building2 className={icon} />, tint: "--t-plum" },
  ];

  const site = siteUrl();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        { "@type": "ListItem", position: 2, name: "Stocks", item: `${site}/stocks` },
        { "@type": "ListItem", position: 3, name: symbol, item: `${site}/stock/${symbol}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Corporation",
      name: meta.name,
      tickerSymbol: `${meta.exchange}:${symbol}`,
      mainEntityOfPage: `${site}/stock/${symbol}`,
    },
  ];

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }}
      />
      <StickyScrollLayout
        hero={heroShell}
        sections={sections}
        rightRail={<StockRightRail symbol={symbol} exchange={meta.exchange} sector={meta.sector} />}
        actions={<QuickActions symbol={symbol} exchange={meta.exchange} />}
        compact={<Suspense fallback={null}><Compact symbol={symbol} exchange={meta.exchange} /></Suspense>}
        lead={
          <StickySection id="overview" className="space-y-4">
            <Suspense fallback={<SectionSkeleton h={180} />}>
              <AtAGlance entry={meta} />
            </Suspense>
            <Suspense fallback={<SectionSkeleton h={420} />}>
              <ChartWithCalls symbol={symbol} exchange={meta.exchange} />
            </Suspense>
          </StickySection>
        }
      >
        <StickySection tab="overview">
          <Suspense fallback={<SectionSkeleton h={180} />}>
            <GoodAndWatch entry={meta} />
          </Suspense>
        </StickySection>

        <StickySection id="price">
          <SectionHeader title="Price" subtitle="Where it stands, whether buyers are holding on, and how it has done beside the market" />
          <div className="space-y-4">
            <Suspense fallback={<SectionSkeleton h={320} />}>
              <PriceLevels symbol={symbol} exchange={meta.exchange} name={meta.name} />
            </Suspense>
            <div className="swipe grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
              <Suspense fallback={<SectionSkeleton h={300} />}><StrengthAndTrend entry={meta} /></Suspense>
              <Suspense fallback={<SectionSkeleton h={300} />}><ReturnsAgainstNifty symbol={symbol} /></Suspense>
              <Suspense fallback={null}><FuturesCard symbol={symbol} /></Suspense>
              <Suspense fallback={null}><IndicesHolding symbol={symbol} /></Suspense>
            </div>
            <Suspense fallback={<SectionSkeleton h={200} />}><PassesScans entry={meta} /></Suspense>
          </div>
        </StickySection>

        <StickySection id="outlook">
          <SectionHeader title="What management said" subtitle="Their latest earnings call or results presentation, in short. Open any line to read the exact words." />
          <Suspense fallback={<SectionSkeleton h={420} />}>
            <OutlookSection symbol={symbol} exchange={meta.exchange} />
          </Suspense>
        </StickySection>

        <StickySection id="financials">
          <SectionHeader title="Results" subtitle="What the company sold, what it kept, and what it owns and owes" />
          <Suspense fallback={<SectionSkeleton h={600} />}>
            <ResultsSection symbol={symbol} exchange={meta.exchange} />
          </Suspense>
        </StickySection>

        <StickySection id="checks">
          <SectionHeader title="Checks" subtitle="Fixed rules, the same for every company. Each shows its working." />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 space-y-4">
              <Suspense fallback={<SectionSkeleton h={360} />}><QuickChecks entry={meta} /></Suspense>
            </div>
            <div className="min-w-0 space-y-4">
              <Suspense fallback={<SectionSkeleton h={360} />}><ScoreCard symbol={symbol} exchange={meta.exchange} /></Suspense>
            </div>
            <Suspense fallback={<SectionSkeleton h={360} />}><AccountCards symbol={symbol} exchange={meta.exchange} /></Suspense>
          </div>
        </StickySection>

        <StickySection id="value">
          <SectionHeader title="Value" subtitle="What today's price asks of the company" />
          <Suspense fallback={<SectionSkeleton h={480} />}>
            <ValueSection symbol={symbol} exchange={meta.exchange} name={meta.name} />
          </Suspense>
        </StickySection>

        <StickySection id="peers">
          <SectionHeader title="Against its peers" subtitle={`${meta.name} ${besideWords(symbol, meta.sector)}`} />
          <Suspense fallback={<SectionSkeleton h={320} />}>
            <div className="space-y-4">
              <SectorPosition symbol={symbol} sector={meta.sector} />
              <PeersSection symbol={symbol} sector={meta.sector} />
            </div>
          </Suspense>
        </StickySection>

        <StickySection id="shareholding">
          <SectionHeader title="Owners" subtitle="Who holds the shares, and how that has changed" />
          <Suspense fallback={<SectionSkeleton h={360} />}>
            <OwnersSection symbol={symbol} exchange={meta.exchange} />
          </Suspense>
        </StickySection>

        <StickySection id="announcements">
          <SectionHeader title="News" subtitle="What the company told the exchange, and headlines that name it" />
          <div className="space-y-4">
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <Panel title="Told to the exchange" lead="Without the routine notices">
                <Suspense fallback={<SectionSkeleton h={200} />}><AnnouncementsSection symbol={symbol} exchange={meta.exchange} /></Suspense>
              </Panel>
              <div id="news" className="min-w-0 scroll-mt-4 lg:scroll-mt-16">
                <Suspense fallback={<SectionSkeleton h={300} />}><NewsSection symbol={symbol} exchange={meta.exchange} limit={12} /></Suspense>
              </div>
            </div>
            <div id="ai-brief" className="scroll-mt-4 lg:scroll-mt-16">
              <Suspense fallback={<SectionSkeleton h={320} />}><AIBriefBlock symbol={symbol} exchange={meta.exchange} /></Suspense>
            </div>
            <Suspense fallback={null}><Story symbol={symbol} exchange={meta.exchange} /></Suspense>
          </div>
        </StickySection>

        <StickySection id="about">
          <SectionHeader title={`About ${meta.name}`} subtitle="The business, what it pays out, and who follows it" />
          <div className="space-y-4">
            <Suspense fallback={<SectionSkeleton h={200} />}>
              <AboutSection symbol={symbol} exchange={meta.exchange} name={meta.name} sector={meta.sector} industry={meta.industry} />
            </Suspense>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <Suspense fallback={<SectionSkeleton />}><Payouts symbol={symbol} exchange={meta.exchange} /></Suspense>
              <Suspense fallback={<SectionSkeleton />}><Analysts symbol={symbol} exchange={meta.exchange} /></Suspense>
            </div>
          </div>
        </StickySection>
      </StickyScrollLayout>

      <SendRow title={`${meta.name} (${symbol}): price, results and owners in plain words.`} />
      <div className="mt-4">
        <Disclaimer variant="bold" />
      </div>
      <Suspense fallback={<NextSteps page="stock" title={`Where else ${meta.name.length > 22 ? symbol : meta.name} turns up`} company={{ symbol, name: meta.name }} />}>
        <Everywhere entry={meta} />
      </Suspense>
    </main>
  );
}

// --- Streamed hero sub-blocks ---

async function HeroPrice({ symbol, exchange, name }: { symbol: string; exchange: "NSE" | "BSE"; name: string }) {
  const [quote, f, calls] = await Promise.all([getQuote(symbol, exchange), getFundamentals(symbol, exchange).catch(() => null), getConcalls()]);
  if (!quote) return <p className="mt-4 text-sm t-muted">Price unavailable right now.</p>;
  return (
    <div className="mt-3 sm:mt-4">
      <LiveHeroPrice initial={quote} symbol={symbol} exchange={exchange} open={isMarketOpen()} />
      <SinceLastVisit symbol={symbol} name={name} price={quote.lastPrice} results={f?.quarters?.at(-1)?.end} call={calls[symbol]?.at} />
    </div>
  );
}

async function HeroNumbers({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [quote, fundamentals, universe] = await Promise.all([getQuote(symbol, exchange), getFundamentals(symbol, exchange), getUniverse()]);
  return <HeroMetrics fundamentals={fundamentals} quote={quote} year={await yearRange(symbol, quote, fundamentals)} roce={universe.find((r) => r.entry.symbol === symbol)?.metrics?.roce} />;
}

function HeroActions({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  return (
    <>
      <AddStockDetailButton symbol={symbol} exchange={exchange} />
      <Link
        href={`/alerts?symbol=${symbol}`}
        className="btn-ghost max-[380px]:!px-1.5"
      >
        <Bell className="h-3.5 w-3.5" /> Set price alert
      </Link>
    </>
  );
}

async function Compact({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const quote = await getQuote(symbol, exchange);
  return quote && <CompactHead symbol={symbol} price={quote.lastPrice} pct={quote.changePct} />;
}

/** The price chart, with the days management spoke to investors marked on it. */
async function ChartWithCalls({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const call = (await getConcalls())[symbol];
  const what = call?.kind === "call" ? "Earnings call transcript filed" : "Results presentation filed";
  const events: ChartMarker[] = [call?.at, call?.previousAt].flatMap((at) => (at ? [{ t: Date.parse(at), kind: "call" as const, label: what }] : []));
  return <PriceChartAdvanced symbol={symbol} exchange={exchange} events={events} />;
}

async function ScoreCard({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [fundamentals, quote] = await Promise.all([getFundamentals(symbol, exchange), getQuote(symbol, exchange)]);
  if (!fundamentals) return <Panel id="scorecard" title="Our score"><p className="text-sm t-muted">There are not enough figures to score this company yet.</p></Panel>;
  return <ScorecardView id="scorecard" scorecard={buildScorecard(fundamentals, quote)} />;
}

/** The story is never written during a visit: this shows the copy the background job wrote (/api/cron/warm-ai), or nothing. */
async function Story({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [fundamentals, quote] = await Promise.all([getFundamentals(symbol, exchange), getQuote(symbol, exchange)]);
  return quote && <WhyCareToday allowLLM={false} symbol={symbol} exchange={exchange} quote={quote} fundamentals={fundamentals} />;
}

async function OwnersSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  // FII/DII/MF/Retail timeline only available for NSE-listed names.
  const nse = exchange === "NSE";
  const [timeline, owners, stakes] = await Promise.all([nse ? getShareholdingTimeline(symbol) : null, nse ? getOwners().then((o) => o[symbol]) : undefined, nse ? getStakes().then((s) => s[symbol]) : undefined]);
  const named = new Map((owners?.holders ?? []).map((h) => [ownerKey(ownerName(h.name, h.kind)), `/investors/${ownerSlug(ownerName(h.name, h.kind))}`]));
  return (
    <div className="space-y-4">
      <Shareholding timeline={timeline} />
      {stakes && <StakeNotes notes={stakes} owners={owners} linkTo={(who) => named.get(ownerKey(who)) ?? null} />}
      {owners && <NamedOwners owners={owners} />}
    </div>
  );
}

async function PeersSection({ symbol, sector }: { symbol: string; sector: import("@/lib/nse-symbols").Sector }) {
  const data = await getScanData();
  if (!data) return <Preparing what="comparison" />;
  const { rows } = data.results;
  const group = tableGroup(symbol);
  const industry = industryOf(symbol);
  if (!group) {
    return <p className="card p-4 text-sm t-mid sm:p-5">No other company among the 750 we cover is in the same line of business{industry ? ` (${industry.basic})` : ""}, so there is no fair comparison to show. Comparing it with unrelated companies in the {sector} sector would mislead.</p>;
  }
  const members = new Set(group.members);
  const all = Object.values(rows).filter((r) => r.s !== symbol && members.has(r.s));
  const peers = all.sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0)).slice(0, 7);
  return (
    <div className="card p-4 sm:p-5">
      <h3 className="t-h3">Same business, side by side</h3>
      <p className="mt-0.5 mb-3 text-sm t-muted">
        {all.length > peers.length ? `The largest of ${groupWords(group, all.length + 1)}` : `All ${groupWords(group, all.length + 1).replace(/^the /, "")}`}{group.level === "sector" ? "" : ", as NSE classifies them"}.
      </p>
      <ScanTable rows={[rows[symbol], ...peers].filter(Boolean)} columns={["sp", "p", "r1y", "pe", "roe", "mc"]} sortBy="mc" toolbar={false} filename={`${symbol}-peers`} />
      {peers.length > 0 && (
        <Link href={compareHref(symbol, ...peers.map((p) => p.s))} prefetch={false} className="mt-3 inline-block text-sm font-medium underline underline-offset-2">
          Compare all {peers.length + 1} on growth, quality, debt and price
        </Link>
      )}
    </div>
  );
}

async function Payouts({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  return <CorporateActions actions={await fetchCorporateActions(symbol, exchange)} />;
}

async function Analysts({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [fundamentals, reports] = await Promise.all([getFundamentals(symbol, exchange), exchange === "NSE" ? fetchBrokerReports(symbol) : Promise.resolve([])]);
  const counts = fundamentals?.analystCounts;
  const rated = counts ? counts.strongBuy + counts.buy + counts.hold + counts.sell + counts.strongSell : 0;
  if (!rated && !reports.length) return <Panel id="analyst" title="Analysts"><p className="text-sm t-muted">No analyst has published a view we can show.</p></Panel>;
  return <AnalystRatings id="analyst" f={fundamentals} reports={reports} />;
}

/** Statements, filings and fundamentals of one company, read once for the three sections that use them. */
const accountsOf = cache(async (symbol: string, exchange: "NSE" | "BSE") => {
  const nse = exchange === "NSE";
  const [f, statements, filed] = await Promise.all([getFundamentals(symbol, exchange), getStatements().catch(() => null), nse ? getFiled().then((all) => all[symbol]) : undefined]);
  const entry = NSE_SYMBOLS.find((e) => e.symbol === symbol)!;
  return { f, filed, entry, lender: isLender(entry.sector), years: withSales(statements?.[symbol] ?? [], f).slice(-4) };
});

async function ResultsSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const { f, filed, entry, lender, years } = await accountsOf(symbol, exchange);
  const words = resultsInWords({ f, years, lender });
  const segments = segmentView(filed, entry.name);
  const reports = exchange === "NSE" ? annualReports(symbol) : [];
  const materials = exchange === "NSE" ? materialsFor(symbol, await getMaterials()) : [];
  const long = (filed?.years ?? []).filter((y) => y.s !== null && y.p !== null);
  // Bars side by side read as year after year, so the run stops where a year is missing.
  const unbroken = long.slice(1 + long.findLastIndex((y, i) => i + 1 < long.length && Number(long[i + 1].end.slice(0, 4)) - Number(y.end.slice(0, 4)) !== 1));
  if (!f && years.length < 2 && !segments) return <Empty>No results available.</Empty>;
  const same = f && sameSource(f, years);
  /** NSE's filings go back further than the four years Yahoo has. */
  const yearly = unbroken.length > years.length && (!f?.currency || f.currency === "INR") ? unbroken.map((y) => ({ end: y.end.slice(0, 4), sales: y.s! * 1e7, profit: y.p! * 1e7 })) : same?.years ?? [];
  // Each part stands on its own source, so one that fails to load does not hide the rest.
  return (
    <div className="space-y-4">
      <ResultsInWords lines={words} />
      {f && <Financials f={f} />}
      <Parts label="Parts of the accounts" items={[
        { id: "sales", label: "Sales and profit", content: (
          <div className="space-y-4">
            <SalesAndProfit quarters={f?.quarters ?? []} years={yearly} statements={years} currency={f?.currency} />
            <LongGrowth years={long} />
          </div>
        ) },
        ...(has(years, "assets", "equity") || (!lender && has(years, "ocf", "profit")) ? [{ id: "balance", label: lender ? "What it owns and owes" : "Debt and cash", content: (
          <div className="grid gap-4 lg:grid-cols-2 [&>:only-child]:lg:col-span-2">
            <BalanceSheet years={years} lender={lender} />
            {!lender && <CashFlow years={years} />}
          </div>
        ) }] : []),
        ...(years.length > 1 ? [{ id: "ratios", label: "Ratios", content: <Ratios years={years} lender={lender} /> }] : []),
        ...(segments || materials.length ? [{ id: "parts", label: segments ? "Where sales come from" : "Raw materials", content: (
          <div className="space-y-4">{segments && <Segments view={segments} url={filed?.url} />}<RawMaterials links={materials} /></div>
        ) }] : []),
        ...(reports.length ? [{ id: "reports", label: "Annual reports", content: <AnnualReports reports={reports} /> }] : []),
      ]} />
    </div>
  );
}

/** What the yearly accounts say when they are put to fixed tests. */
async function AccountCards({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const { filed, lender, years } = await accountsOf(symbol, exchange);
  const checks = accountChecks(years, filed, lender), tests = healthTests(years, lender);
  return <>{checks && <RedFlags checks={checks} />}{tests && <HealthScore tests={tests} />}</>;
}

/** The yearly chart and the statements below it must agree, so both read the statements when those are complete. */
function sameSource(f: Fundamentals, years: YearFigures[]): Fundamentals {
  const full = years.filter((y) => y.sales !== undefined && y.profit !== undefined);
  if (full.length < 3 || (f.currency && f.currency !== "INR")) return f;
  return { ...f, years: full.map((y) => ({ end: y.y.slice(0, 4), sales: y.sales! * 1e7, profit: y.profit! * 1e7 })) };
}

async function ValueSection({ symbol, exchange, name }: { symbol: string; exchange: "NSE" | "BSE"; name: string }) {
  const [{ f, years }, quote, universe] = await Promise.all([accountsOf(symbol, exchange), getQuote(symbol, exchange), getUniverse()]);
  const row = universe.find((r) => r.entry.symbol === symbol);
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel id="priced-in" title="How fast must profit grow?" lead="For today's price to pay off">
          <PricedIn name={name} price={quote?.lastPrice ?? null} pe={f?.trailingPE ?? null} past3={row?.metrics?.profit3 ?? null} lastQuarter={typeof f?.earningsGrowth === "number" ? f.earningsGrowth * 100 : null} />
        </Panel>
        <ValuationHistory symbol={symbol} exchange={exchange} years={years} peNow={f?.trailingPE ?? null} price={quote?.lastPrice ?? null} eps={f?.trailingEps ?? null} />
      </div>
      {f && <KeyStats f={f} year={await yearRange(symbol, quote, f)} />}
    </div>
  );
}

async function OutlookSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [calls, outlooks, documents, f, allNotes, demerged] = await Promise.all([getConcalls(), getOutlooks(), getDocuments(symbol).catch(() => []), getFundamentals(symbol, exchange), getDocNotes(), demergedOn(symbol)]);
  const notes = Object.fromEntries(documents.flatMap((d) => (allNotes[d.url] ? [[d.url, allNotes[d.url]]] : [])));
  const call = calls[symbol] ?? null;
  // Companies read before call summaries existed still have their expectations.
  if (!call && outlooks[symbol]) return <ManagementOutlook outlook={outlooks[symbol]} documents={documents} notes={notes} />;
  return <ConcallSummary call={call} outlook={outlooks[symbol] ?? null} quality={demerged ? null : resultQuality(f)} demerged={!!demerged} documents={documents} notes={notes} />;
}

async function AnnouncementsSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  if (exchange !== "NSE") return <p className="text-sm t-muted">Only NSE filings are covered.</p>;
  const found = await getAnnouncements(symbol);
  if (!found) return <p className="text-sm t-muted">NSE is not answering right now. Try again in a few minutes.</p>;
  if (!found.items.length) return <p className="text-sm t-muted">Nothing beyond routine notices since {new Date(found.since).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}.</p>;
  return <AnnouncementList compact items={found.items.slice(0, 12)} kinds={KINDS} covered={[symbol]} />;
}


async function AboutSection({
  symbol,
  exchange,
  name,
  sector,
  industry,
}: {
  symbol: string;
  exchange: "NSE" | "BSE";
  name: string;
  sector?: string;
  industry?: string;
}) {
  const fundamentals = await getFundamentals(symbol, exchange);
  return (
    <AboutCompany
      name={name}
      symbol={symbol}
      fundamentals={fundamentals}
      fallbackSector={sector}
      fallbackIndustry={industry}
    />
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm t-mid">{subtitle}</p>}
    </div>
  );
}

function SectionSkeleton({ h = 256 }: { h?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h }} />;
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="card p-4 text-sm t-mid sm:p-5">{children}</p>
  );
}
