import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getQuote } from "@/lib/upstox";
import { getFundamentals, type Fundamentals } from "@/lib/fundamentals";
import { fetchBrokerReports } from "@/lib/trendlyne-brokers";
import { getShareholdingTimeline } from "@/lib/xbrl-shp";
import { fetchYahooHistory } from "@/lib/history";
import { fetchCorporateActions } from "@/lib/events";
import { buildScorecard } from "@/lib/scorecard";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { formatINR, cn, symbolParam } from "@/lib/utils";
import { siteUrl } from "@/lib/seo";
import { AddStockDetailButton } from "@/components/AddStockDetailButton";
import { PriceChartAdvanced } from "@/components/PriceChartAdvanced";
import { RangeBar } from "@/components/RangeBar";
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
import { StockLogo } from "@/components/StockLogo";
import { LiveHeroPrice } from "@/components/LiveHeroPrice";
import { AtAGlance } from "@/components/stock/AtAGlance";
import { ExploreProgress } from "@/components/ExploreProgress";
import { RecentStocks, SinceLastVisit } from "@/components/stock/SinceLastVisit";
import { StickyScrollLayout, StickySection, type StickySection as TS } from "@/components/StickyScrollLayout";
import { NewsSection } from "@/components/NewsSection";
import { RelatedSurfaces } from "@/components/RelatedSurfaces";
import { StockInsights } from "@/components/stock/StockInsights";
import { ReportedResults } from "@/components/stock/ReportedResults";
import { HealthScore, StatementTables } from "@/components/stock/Statements";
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
import { SectorPosition, besideWords } from "@/components/stock/SectorPosition";
import { groupWords, industryOf, tableGroup } from "@/lib/peer-group";
import { AnnouncementList } from "@/components/AnnouncementList";
import { KINDS, getAnnouncements } from "@/lib/announcements";
import { HeroMetrics } from "@/components/stock/HeroMetrics";
import { ShareButton } from "@/components/stock/ShareButton";
import { MobileActionBar } from "@/components/stock/MobileActionBar";
import { ScanTable } from "@/components/scans/ScanTable";
import { Preparing } from "@/components/scans/Preparing";
import { getScanData } from "@/lib/scan-data";
import { CorporateActions } from "@/components/stock/CorporateActions";
import { StockRightRail } from "@/components/stock/StockRightRail";
import { getPeers } from "@/lib/peers";
import { resultsInWords } from "@/lib/results-in-words";
import { ResultsInWords } from "@/components/stock/ResultsInWords";
import { Bell } from "lucide-react";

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
  const title = `${meta.name} (${symbol}) Share Price · Live ${meta.exchange}`;
  const description = `Live ${meta.name} (${symbol}) share price on ${meta.exchange}. Charts, scorecard, key stats, financials, analyst ratings, and news. Sector: ${meta.sector}.`;
  const url = `/stock/${symbol}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website" },
    twitter: { card: "summary_large_image", title, description },
    keywords: [
      `${symbol} share price`,
      `${meta.name} share price`,
      `${symbol} stock`,
      `${meta.name} stock analysis`,
      `${symbol} ${meta.exchange}`,
      `${meta.sector} stocks India`,
    ],
  };
}

export default async function StockDetailPage(props: { params: Promise<{ symbol: string }> }) {
  const params = await props.params;
  const symbol = symbolParam(params.symbol);
  const meta = NSE_SYMBOLS.find((s) => s.symbol === symbol);
  if (!meta) notFound();

  const heroShell = (
    <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <StockLogo symbol={symbol} sector={meta.sector} size="md" animated={false} />
          <div className="min-w-0">
            <h1 className="t-hero">{meta.name}</h1>
            <p className="text-sm t-muted">
              {symbol} on {meta.exchange} · <Link href={`/sectors/${encodeURIComponent(meta.sector)}`} className="underline-offset-4 hover:underline">{meta.sector}</Link>
              {meta.industry && meta.industry !== meta.sector ? ` · ${meta.industry}` : ""}
            </p>
          </div>
        </div>
        <Suspense fallback={<div className="mt-4 h-12 w-56 rounded shimmer" />}>
          <HeroPrice symbol={symbol} exchange={meta.exchange} name={meta.name} />
        </Suspense>
      </div>
      <div className="w-full lg:w-auto">
        <Suspense fallback={<div className="h-11 rounded shimmer lg:w-96" />}>
          <HeroNumbers symbol={symbol} exchange={meta.exchange} />
        </Suspense>
        <div className="mt-4 flex flex-wrap gap-2 lg:justify-end">
          <Suspense fallback={<div className="h-9 w-40 rounded shimmer" />}>
            <HeroActions symbol={symbol} exchange={meta.exchange} />
          </Suspense>
          <Link href={`/tools/returns?s=${encodeURIComponent(symbol)}`} className="btn-ghost">What if I had invested?</Link>
          <ShareButton symbol={symbol} name={meta.name} />
        </div>
      </div>
    </div>
  );

  const sections: TS[] = [
    { id: "glance", label: "In one look" },
    { id: "overview", label: "Overview" },
    { id: "checks", label: "Quick checks" },
    { id: "outlook", label: "Earnings call" },
    { id: "financials", label: "Results" },
    { id: "priced-in", label: "What the price expects" },
    { id: "peers", label: "Against its peers" },
    { id: "announcements", label: "Announcements" },
    { id: "news", label: "News" },
    { id: "ai-brief", label: "AI summary" },
    { id: "performance", label: "Returns" },
    { id: "scorecard", label: "Scores" },
    { id: "fundamentals", label: "Fundamentals" },
    { id: "shareholding", label: "Owners" },
    { id: "corporate-actions", label: "Dividends and splits" },
    { id: "analyst", label: "Analysts" },
    { id: "about", label: "About" },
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StickyScrollLayout
        hero={heroShell}
        sections={sections}
        rightRail={<StockRightRail symbol={symbol} exchange={meta.exchange} sector={meta.sector} />}
      >
        <StickySection id="glance">
          <SectionHeader title="In one look" subtitle={`What most people want to know about ${meta.name} first`} />
          <Suspense fallback={<SectionSkeleton h={180} />}>
            <AtAGlance entry={meta} />
          </Suspense>
        </StickySection>

        <StickySection id="overview">
          <SectionHeader title="Overview" subtitle="Price with moving averages, volume and RSI" />
          <PriceChartAdvanced symbol={symbol} exchange={meta.exchange} />
          <Suspense fallback={<SectionSkeleton h={140} />}>
            <DayStats symbol={symbol} exchange={meta.exchange} />
          </Suspense>
        </StickySection>

        <StickySection id="checks">
          <Suspense fallback={<SectionSkeleton h={360} />}>
            <StockInsights entry={meta} />
          </Suspense>
        </StickySection>

        <StickySection id="outlook">
          <SectionHeader title="Latest earnings call" subtitle="What management said, in short. Open any line to read the exact words." />
          <Suspense fallback={<SectionSkeleton h={420} />}>
            <OutlookSection symbol={symbol} exchange={meta.exchange} />
          </Suspense>
        </StickySection>

        <Suspense fallback={<SectionSkeleton />}>
          <FinancialsSection symbol={symbol} exchange={meta.exchange} />
        </Suspense>
        <StickySection id="priced-in">
          <SectionHeader title="What the price expects" subtitle="How fast profit must grow for today's price to pay off" />
          <Suspense fallback={<SectionSkeleton h={240} />}>
            <PricedInSection symbol={symbol} exchange={meta.exchange} name={meta.name} />
          </Suspense>
        </StickySection>
        <StickySection id="peers">
          <SectionHeader title="Against its peers" subtitle={`${meta.name} ${besideWords(symbol, meta.sector)}`} />
          <Suspense fallback={<SectionSkeleton h={320} />}>
            <SectorPosition symbol={symbol} sector={meta.sector} />
            <PeersSection symbol={symbol} sector={meta.sector} />
          </Suspense>
        </StickySection>

        <StickySection id="announcements">
          <SectionHeader title="Announcements" subtitle="What the company told the exchange, without the routine notices" />
          <Suspense fallback={<SectionSkeleton h={200} />}>
            <AnnouncementsSection symbol={symbol} exchange={meta.exchange} />
          </Suspense>
        </StickySection>

        <StickySection id="news">
          <SectionHeader title={`News about ${symbol}`} subtitle="Only headlines that name the company" />
            <Suspense fallback={<SectionSkeleton h={300} />}>
              <NewsSection symbol={symbol} exchange={meta.exchange} limit={12} />
            </Suspense>
        </StickySection>

        <StickySection id="ai-brief">
          <SectionHeader
            title="AI summary"
            subtitle="Written by a language model from recent news and reported figures. It can be wrong."
          />
            <Suspense fallback={<SectionSkeleton h={320} />}>
              <AIBriefBlock symbol={symbol} exchange={meta.exchange} />
            </Suspense>
        </StickySection>

        <StickySection id="performance">
          <SectionHeader title="Returns" subtitle="Beside the Nifty over the same days" />
          <Suspense fallback={<SectionSkeleton h={180} />}>
            <ReturnsAgainstNifty symbol={symbol} />
          </Suspense>
        </StickySection>

        <Suspense fallback={<SectionSkeleton />}>
          <ScorecardSection symbol={symbol} exchange={meta.exchange} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton />}>
          <FundamentalsSection symbol={symbol} exchange={meta.exchange} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton />}>
          <ShareholdingSection symbol={symbol} exchange={meta.exchange} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton />}>
          <CorporateActionsSection symbol={symbol} exchange={meta.exchange} />
        </Suspense>
        <Suspense fallback={<SectionSkeleton />}>
          <AnalystSection symbol={symbol} exchange={meta.exchange} />
        </Suspense>

        <StickySection id="about">
          <SectionHeader title={`About ${meta.name}`} subtitle="Business summary and company profile" />
          <Suspense fallback={<SectionSkeleton h={200} />}>
            <AboutSection
              symbol={symbol}
              exchange={meta.exchange}
              name={meta.name}
              sector={meta.sector}
              industry={meta.industry}
            />
          </Suspense>
        </StickySection>
      </StickyScrollLayout>

      <Suspense fallback={null}>
        <MobileActionBarWrapper symbol={symbol} exchange={meta.exchange} name={meta.name} />
      </Suspense>

      <div className="mt-10 pb-24 lg:pb-0">
        <Disclaimer variant="bold" />
      </div>
      <Suspense fallback={null}>
        <StockNext symbol={symbol} name={meta.name} sector={meta.sector} />
      </Suspense>
      <ExploreProgress suggest={["compare", "concalls", "watchlist", "alerts"]} />
      <RecentStocks exclude={symbol} className="mt-8" />
    </main>
  );
}

/** Where to go next from this stock: its closest rivals first. */
async function StockNext({ symbol, name, sector }: { symbol: string; name: string; sector: import("@/lib/nse-symbols").Sector }) {
  const peers = await getPeers(symbol, sector, 2).catch(() => []);
  return <RelatedSurfaces kind="stock" contextSymbol={symbol} contextName={name} sector={sector} peers={peers.map((r) => ({ symbol: r.entry.symbol, name: r.entry.name }))} />;
}

// --- Streamed hero sub-blocks ---

async function HeroPrice({ symbol, exchange, name }: { symbol: string; exchange: "NSE" | "BSE"; name: string }) {
  const [quote, f, calls] = await Promise.all([getQuote(symbol, exchange), getFundamentals(symbol, exchange).catch(() => null), getConcalls()]);
  if (!quote) return <p className="mt-4 text-sm t-muted">Price unavailable right now.</p>;
  return (
    <div className="mt-4">
      <LiveHeroPrice initial={quote} symbol={symbol} exchange={exchange} />
      <SinceLastVisit symbol={symbol} name={name} price={quote.lastPrice} results={f?.quarters?.at(-1)?.end} call={calls[symbol]?.at} />
    </div>
  );
}

async function HeroNumbers({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [quote, fundamentals, universe] = await Promise.all([getQuote(symbol, exchange), getFundamentals(symbol, exchange), getUniverse()]);
  return <HeroMetrics fundamentals={fundamentals} quote={quote} roce={universe.find((r) => r.entry.symbol === symbol)?.metrics?.roce} />;
}



function MobileActionBarWrapper({ symbol, exchange, name }: { symbol: string; exchange: "NSE" | "BSE"; name: string }) {
  return <MobileActionBar symbol={symbol} exchange={exchange} name={name} />;
}

function HeroActions({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  return (
    <>
      <AddStockDetailButton symbol={symbol} exchange={exchange} />
      <Link
        href={`/alerts?symbol=${symbol}`}
        className="btn-ghost"
      >
        <Bell className="h-3.5 w-3.5" /> Set price alert
      </Link>
    </>
  );
}

async function DayStats({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const quote = await getQuote(symbol, exchange);
  if (!quote) return null;
  const prevClose = quote.lastPrice - quote.change;
  const changeColor = quote.change >= 0 ? "accent" : "danger";
  return (
    <div className="surface mt-5 p-4 sm:p-5">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Prev Close" value={formatINR(prevClose)} />
        <Stat label="Day High" value={formatINR(quote.dayHigh)} />
        <Stat label="Day Low" value={formatINR(quote.dayLow)} />
        <Stat
          label="Change"
          value={`${quote.change >= 0 ? "+" : ""}${formatINR(quote.change)}`}
          color={changeColor}
        />
      </div>
    </div>
  );
}

async function ScorecardSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [fundamentals, quote] = await Promise.all([
    getFundamentals(symbol, exchange),
    getQuote(symbol, exchange),
  ]);
  const scorecard = fundamentals ? buildScorecard(fundamentals, quote) : null;
  return (
    <StickySection id="scorecard">
      <SectionHeader title="Scores" subtitle="Four scores out of 100, worked out by fixed rules" />
      {scorecard ? (
        <ScorecardView scorecard={scorecard} />
      ) : (
        <Empty>Scorecard unavailable for this stock.</Empty>
      )}
    </StickySection>
  );
}

async function FundamentalsSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  // The story is never written during a visit: the page shows the copy the background
  // job wrote (/api/cron/warm-ai), or a plain one built from the figures.
  const [fundamentals, quote] = await Promise.all([
    getFundamentals(symbol, exchange),
    getQuote(symbol, exchange),
  ]);
  const allowLLM = false;
  const yearHigh = quote?.yearHigh ?? fundamentals?.yearHigh;
  const yearLow = quote?.yearLow ?? fundamentals?.yearLow;
  return (
    <StickySection id="fundamentals">
      <SectionHeader title="Fundamentals" subtitle="Key metrics and 52-week range" />
      <div className="space-y-5">
        {quote && (
            <WhyCareToday allowLLM={allowLLM} symbol={symbol} exchange={exchange} quote={quote} fundamentals={fundamentals} />
        )}
        {quote && yearHigh && yearLow && (
            <RangeBar low={yearLow} high={yearHigh} current={quote.lastPrice} />
        )}
        {fundamentals && (
          <KeyStats f={fundamentals} />
        )}
      </div>
    </StickySection>
  );
}

async function ShareholdingSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  // FII/DII/MF/Retail timeline only available for NSE-listed names.
  const timeline = exchange === "NSE" ? await getShareholdingTimeline(symbol) : null;
  return (
    <StickySection id="shareholding">
      <SectionHeader title="Owners" subtitle="Who holds the shares, and how that has changed" />
      <Shareholding timeline={timeline} />
    </StickySection>
  );
}

async function PeersSection({ symbol, sector }: { symbol: string; sector: import("@/lib/nse-symbols").Sector }) {
  const data = await getScanData();
  if (!data) return <Preparing what="comparison" />;
  const { rows } = data.results;
  const group = tableGroup(symbol);
  const industry = industryOf(symbol);
  if (!group) {
    return <p className="text-sm t-muted">No other company among the 750 we cover is in the same line of business{industry ? ` (${industry.basic})` : ""}, so there is no fair comparison to show. Comparing it with unrelated companies in the {sector} sector would mislead.</p>;
  }
  const members = new Set(group.members);
  const all = Object.values(rows).filter((r) => r.s !== symbol && members.has(r.s));
  const peers = all.sort((a, b) => (b.mc ?? 0) - (a.mc ?? 0)).slice(0, 7);
  return (
    <div>
      <h3 className="t-h3">Same business, side by side</h3>
      <p className="mt-0.5 mb-3 text-sm t-muted">
        {all.length > peers.length ? `The largest of ${groupWords(group, all.length + 1)}` : `All ${groupWords(group, all.length + 1).replace(/^the /, "")}`}{group.level === "sector" ? "" : ", as NSE classifies them"}.
      </p>
      <ScanTable rows={[rows[symbol], ...peers].filter(Boolean)} columns={["sp", "p", "r1y", "pe", "roe", "mc"]} sortBy="mc" toolbar={false} filename={`${symbol}-peers`} />
    </div>
  );
}

async function CorporateActionsSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const actions = await fetchCorporateActions(symbol, exchange);
  return (
    <StickySection id="corporate-actions">
      <SectionHeader title="Dividends and splits" subtitle="Past five years, newest first" />
      <CorporateActions actions={actions} />
    </StickySection>
  );
}

async function FinancialsSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const fundamentals = await getFundamentals(symbol, exchange);
  const [statements, entry] = [await getStatements().catch(() => null), NSE_SYMBOLS.find((e) => e.symbol === symbol)];
  const years = withSales(statements?.[symbol] ?? [], fundamentals).slice(-4);
  const tests = entry ? healthTests(years, isLender(entry.sector)) : null;
  const words = resultsInWords({ f: fundamentals, years, lender: entry ? isLender(entry.sector) : false });
  return (
    <StickySection id="financials">
      <SectionHeader title="Results" subtitle="What the company sold and what it kept" />
      {!fundamentals && years.length > 1 ? (
        // The quarterly figures did not load; the yearly statements still tell most of it.
        <div className="space-y-8">
          <ResultsInWords lines={words} />
          {tests && <HealthScore tests={tests} />}
          <StatementTables years={years} />
        </div>
      ) : fundamentals ? (
        <div className="space-y-8">
          <ResultsInWords lines={words} />
          <ReportedResults f={sameSource(fundamentals, years)} />
          <Financials f={fundamentals} />
          {tests && <HealthScore tests={tests} />}
          {years.length > 1 && <StatementTables years={years} />}
        </div>
      ) : <Empty>No results available.</Empty>}
    </StickySection>
  );
}

async function AnalystSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [fundamentals, brokerReports] = await Promise.all([
    getFundamentals(symbol, exchange),
    exchange === "NSE" ? fetchBrokerReports(symbol) : Promise.resolve([]),
  ]);
  const hasData = (fundamentals?.analystCounts?.buy ?? 0) + (fundamentals?.analystCounts?.strongBuy ?? 0)
    + (fundamentals?.analystCounts?.hold ?? 0) + (fundamentals?.analystCounts?.sell ?? 0)
    + (fundamentals?.analystCounts?.strongSell ?? 0) > 0 || brokerReports.length > 0;
  return (
    <StickySection id="analyst">
      <SectionHeader title="Analysts" subtitle="What brokers have published. These are their views, not ours" />
      {hasData ? (
          <AnalystRatings f={fundamentals} reports={brokerReports} />
      ) : <Empty>No analyst ratings available.</Empty>}
    </StickySection>
  );
}

/** The yearly chart and the statements below it must agree, so both read the statements when those are complete. */
function sameSource(f: Fundamentals, years: YearFigures[]): Fundamentals {
  const full = years.filter((y) => y.sales !== undefined && y.profit !== undefined);
  if (full.length < 3 || (f.currency && f.currency !== "INR")) return f;
  return { ...f, years: full.map((y) => ({ end: y.y.slice(0, 4), sales: y.sales! * 1e7, profit: y.profit! * 1e7 })) };
}

async function PricedInSection({ symbol, exchange, name }: { symbol: string; exchange: "NSE" | "BSE"; name: string }) {
  const [f, quote, universe] = await Promise.all([getFundamentals(symbol, exchange), getQuote(symbol, exchange), getUniverse()]);
  const row = universe.find((r) => r.entry.symbol === symbol);
  const statements = await getStatements().catch(() => null);
  return (
    <>
      <PricedIn name={name} price={quote?.lastPrice ?? null} pe={f?.trailingPE ?? null} past3={row?.metrics?.profit3 ?? null} lastQuarter={typeof f?.earningsGrowth === "number" ? f.earningsGrowth * 100 : null} />
      <ValuationHistory symbol={symbol} exchange={exchange} years={withSales(statements?.[symbol] ?? [], f).slice(-4)} peNow={f?.trailingPE ?? null} />
    </>
  );
}

async function OutlookSection({ symbol, exchange }: { symbol: string; exchange: "NSE" | "BSE" }) {
  const [calls, outlooks, documents, f, allNotes] = await Promise.all([getConcalls(), getOutlooks(), getDocuments(symbol).catch(() => []), getFundamentals(symbol, exchange), getDocNotes()]);
  const notes = Object.fromEntries(documents.flatMap((d) => (allNotes[d.url] ? [[d.url, allNotes[d.url]]] : [])));
  const call = calls[symbol] ?? null;
  // Companies read before call summaries existed still have their expectations.
  if (!call && outlooks[symbol]) return <ManagementOutlook outlook={outlooks[symbol]} documents={documents} notes={notes} />;
  return <ConcallSummary call={call} outlook={outlooks[symbol] ?? null} quality={resultQuality(f)} documents={documents} notes={notes} />;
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

function SectionHeader({ title, subtitle, badge }: { title: string; subtitle?: string; badge?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between">
      <div>
        <h2 className="t-h1">{title}</h2>
        {subtitle && <p className="t-caption t-muted">{subtitle}</p>}
      </div>
          </div>
  );
}

function SectionSkeleton({ h = 256 }: { h?: number }) {
  return <div className="shimmer rounded-lg" style={{ height: h }} />;
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="surface-outline rounded-lg border-dashed p-6 t-body t-muted">
      {children}
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: "accent" | "danger" }) {
  return (
    <div>
      <div className="t-label">{label}</div>
      <div className={cn(
        "mt-1 t-num text-lg font-bold",
        color === "accent" && "text-accent",
        color === "danger" && "text-danger",
      )}>
        {value}
      </div>
    </div>
  );
}
