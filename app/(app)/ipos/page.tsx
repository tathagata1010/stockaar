import { Draw } from "@/components/ipos/Draw";
import { IpoList } from "@/components/ipos/IpoList";
import { NowCards } from "@/components/ipos/NowCards";
import { Rush } from "@/components/ipos/Rush";
import { WaterLine } from "@/components/ipos/WaterLine";
import { PageFooter } from "@/components/PageFooter";
import { StickyScrollLayout, StickySection } from "@/components/StickyScrollLayout";
import { Panel } from "@/components/ui/Panel";
import { Dices, List, Waves } from "lucide-react";
import { getIssues } from "@/lib/ipo-data";
import { drawsFrom, LAST, nowOf, rowsOf, rushOf, rushSays, statusSays } from "@/lib/ipo-view";
import type { Board } from "@/lib/ipos";
import { dateOf } from "@/lib/market-view";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: "IPO Status Today: Subscription, Listing Gains",
  description: "Which IPOs are open now, how many times over they were asked for, when they list, and how the last 100 have done since. Main board and SME, from NSE. Free, no login.",
  alternates: { canonical: "/ipos" },
  keywords: ["IPO subscription status", "upcoming IPO", "IPO listing gain", "IPO allotment chance", "SME IPO"],
});

const BOARDS: { id: Board; label: string }[] = [{ id: "main", label: "Main board" }, { id: "sme", label: "Small companies" }];
const ANSWERS: [string, string][] = [
  ["What is a lot?", "The fewest shares you can ask for. On the main board it costs up to about ₹15,000. On the small companies' board, one person has to ask for at least two lots, which is more than ₹2 lakh."],
  ["Does asking for more lots help?", "Not once small investors have asked for more than is kept for them. Then lots are drawn, and each person drawn gets one lot, however many they asked for."],
  ["When do I get my money back?", "It never leaves your account until shares are given to you. It is only held, and freed when you are not drawn, usually the second working day after bids close."],
  ["Why is there no grey market price here?", "Nobody publishes one officially, so nobody can check it. The figures here are NSE's own."],
];

const icon = "h-3.5 w-3.5";
const SECTIONS = [
  { id: "now", label: "At a glance", hint: "The last hundred, and what is next", icon: <Waves className={icon} />, tint: "--t-sky" },
  { id: "chance", label: "Your odds", hint: "Would you have got any?", icon: <Dices className={icon} />, tint: "--t-sun" },
  { id: "all", label: "Every listing", hint: "A year of them, a line on each", icon: <List className={icon} />, tint: "--t-sea" },
];

export default async function IpoPage() {
  const file = await getIssues(), now = Date.now(), boards = BOARDS.map((b) => ({ ...b, rows: rowsOf(file, b.id) })).filter((b) => b.rows.length >= 10), current = nowOf(file, now), main = boards.find((b) => b.id === "main")?.rows ?? [], rush = rushOf(main), draws = drawsFrom(file, now);
  return (
    <main>
      <StickyScrollLayout
        sections={SECTIONS}
        hero={<><h1 className="t-hero">IPO corner</h1><p className="mt-1.5 text-sm t-mid">{statusSays(file, now)}</p></>}
      >
        <StickySection id="now" className="space-y-8">
          {boards.length > 0 && <WaterLine boards={boards.map((b) => ({ ...b, rows: b.rows.slice(0, LAST).reverse() }))} />}
          <div>
            <h2 className="t-h2 mb-3">Open, waiting or just listed</h2>
            <NowCards issues={current} now={now} />
          </div>
        </StickySection>
        <StickySection id="chance" className="space-y-8">
          <div className="grid gap-4 lg:grid-cols-2">
            {draws.length > 0 && <Panel title="Would you have got any?" lead="A hundred people ask for one lot each" note="A made-up draw, to show the odds. The real one is held by the issue's registrar."><Draw issues={draws} /></Panel>}
            {rush.length > 1 && <Panel title="Does a rush mean a good buy?" lead={rushSays(rush)} note={`The middle listing of each group, by how many times over its shares were asked for. Main board, the last ${main.length} listings. What happened before need not happen again.`}><Rush groups={rush} /></Panel>}
          </div>
          <div>
            <h2 className="t-h2 mb-2">Before you apply</h2>
            <div className="grid gap-x-8 md:grid-cols-2">
              {ANSWERS.map(([q, a]) => <details key={q} className="group border-b border-hairline"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-lg leading-none t-muted transition-transform group-open:rotate-45">+</span></summary><p className="pb-3 text-sm leading-relaxed t-mid">{a}</p></details>)}
            </div>
          </div>
        </StickySection>
        <StickySection id="all">
          <h2 className="t-h2 mb-3">Every listing of the past year</h2>
          <IpoList boards={boards} />
        </StickySection>
      </StickyScrollLayout>
      <p className="mt-6 t-caption">From NSE&rsquo;s list of issues and its price file for {dateOf(file.day)}. Gains are against the price paid in the IPO, with later splits and bonuses undone and dividends left out. Shares sold only on BSE are not included.</p>
      <PageFooter page="ipos" />
    </main>
  );
}
