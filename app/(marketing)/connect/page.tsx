import { FileText, History, ListChecks, Search, type LucideIcon } from "lucide-react";
import { AskDemo } from "@/components/AskDemo";
import { CopyText } from "@/components/CopyText";
import { Panel } from "@/components/ui/Panel";
import { siteUrl, preview } from "@/lib/seo";
import { APP_NAME } from "@/lib/constants";
import { demoOf } from "@/lib/ask-demo";
import { getScanData } from "@/lib/scan-data";

export const dynamic = "force-dynamic";

export const metadata = preview({
  title: `Use ${APP_NAME} Inside Claude and ChatGPT (Free MCP Server)`,
  description: `Connect the NSE stock scans, checks and screener of ${APP_NAME} to Claude, ChatGPT and other AI assistants with one address. Free, read-only, no account.`,
  alternates: { canonical: "/connect" },
});

const ASK = [
  `Which scans does ITC pass on ${APP_NAME}, and what are the rules?`,
  "Find IT companies with return on equity above 20% and little debt.",
  "Run the six-month breakouts scan. Did stocks on it do better than any other stock?",
];

const CAN: [string, string, LucideIcon, string][] = [
  ["List scans", "Every ready-made scan, its exact rule and how many stocks pass now.", ListChecks, "sky"],
  ["Run a scan", "The stocks on one list, and what happened after it in the past.", History, "sea"],
  ["Stock summary", "Eight plain checks, the strength rating, the scans a stock passes, and its latest earnings call in short.", FileText, "sun"],
  ["Find stocks", "The full screener, by filter.", Search, "plum"],
];

export default async function ConnectPage() {
  const data = await getScanData().catch(() => null), demo = data ? demoOf(data) : [];
  return (
    <main>
      <div className="page-head">
        <h1 className="t-hero">Use {APP_NAME} inside your AI assistant</h1>
        <p className="mt-1 max-w-2xl text-sm t-mid">Ask Claude, ChatGPT or any assistant that supports MCP about Indian stocks, and it can look up the scans of {APP_NAME} instead of guessing.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Add this address" lead="In your assistant's settings, look for connectors and add a custom one">
          <CopyText text={`${siteUrl()}/api/mcp`} />
          <p className="mt-3 text-sm leading-relaxed t-mid">Free, no account, and it can only read. Some assistants offer custom connectors on paid plans only.</p>
        </Panel>
        <Panel title="Then ask" lead={demo.length ? "For example, with today's figures. Your assistant puts the answer in its own words." : "For example"}>
          {demo.length ? <AskDemo list={demo} /> : (
            <ul className="space-y-2.5">
              {ASK.map((q) => <li key={q} className="w-fit rounded-lg bg-bg-2 px-3.5 py-2.5 text-sm">{q}</li>)}
            </ul>
          )}
        </Panel>
      </div>
      <h2 className="mt-8 t-h2">What it can look up</h2>
      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CAN.map(([name, what, Icon, tint]) => (
          <li key={name} className="card p-5">
            <span aria-hidden className="icon-tile" style={{ "--tint": `var(--t-${tint})` } as React.CSSProperties}><Icon className="h-5 w-5" /></span>
            <h3 className="mt-3 font-semibold">{name}</h3>
            <p className="mt-1 text-sm leading-relaxed t-mid">{what}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 max-w-3xl text-sm leading-relaxed t-muted">Your assistant sends {APP_NAME} only the lookup it needs, such as a company name or a filter. Assistants can still make mistakes, so open the link it gives you and check. Nothing here is investment advice.</p>
    </main>
  );
}
