import { PortfolioAnalyzer } from "@/components/PortfolioAnalyzer";
import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { PageFooter } from "@/components/PageFooter";
import { Briefcase } from "lucide-react";
import { AppShell } from "@/components/shell/AppShell";

export const revalidate = 3600;

export const metadata = {
  title: "Portfolio Analyzer: P/L and Sector Concentration",
  description: "Paste your NSE holdings to see profit and loss, sector concentration and risk warnings. Free, no login.",
  alternates: { canonical: "/tools/portfolio" },
};


export default function PortfolioPage() {
  const sectorBySymbol: Record<string, string> = {};
  for (const s of NSE_SYMBOLS) sectorBySymbol[s.symbol] = s.sector;

  return (
    <AppShell>
      <section className="page-head">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="t-hero">
              Portfolio Analyzer
            </h1>
            <p className="mt-1 text-sm t-mid">
              Paste your holdings to see live P/L, sector concentration, and risk warnings — nothing leaves your browser except live price lookups.
            </p>
          </div>
        </div>
      </section>

      <PortfolioAnalyzer sectorBySymbol={sectorBySymbol} />

      <PageFooter kind="market" page="portfolio" />
    </AppShell>
  );
}
