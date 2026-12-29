import { Portfolio } from "@/components/holdings/Portfolio";
import { PageFooter } from "@/components/PageFooter";
import { AppShell } from "@/components/shell/AppShell";
import { preview } from "@/lib/seo";

export const revalidate = 3600;

export const metadata = preview({
  title: "Portfolio Tracker: Your Real Yearly Return Against the Nifty",
  description: "Add the trade or holdings file from Zerodha, Groww, Upstox or any broker. See your yearly return, the Nifty on the same days, sectors and dividends. The file is read on your device. Free, no login.",
  alternates: { canonical: "/tools/portfolio" },
});

export default function PortfolioPage() {
  return (
    <AppShell>
      <section className="page-head">
        <h1 className="t-hero">Your portfolio</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">What you hold, how it got there, and what is worth a look.<span className="max-sm:hidden"> Your broker&rsquo;s file is read on this device and never uploaded.</span></p>
      </section>
      <Portfolio />
      <PageFooter page="portfolio" />
    </AppShell>
  );
}
