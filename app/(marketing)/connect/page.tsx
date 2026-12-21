import { CopyText } from "@/components/CopyText";
import { siteUrl } from "@/lib/seo";

export const metadata = {
  title: "Use Stockaar Inside Claude and ChatGPT (Free MCP Server)",
  description: "Connect Stockaar's NSE stock scans, checks and screener to Claude, ChatGPT and other AI assistants with one address. Free, read-only, no account.",
  alternates: { canonical: "/connect" },
};

const ASK = [
  "Which scans does ITC pass on Stockaar, and what are the rules?",
  "Find IT companies with return on equity above 20% and little debt.",
  "Run the six-month breakouts scan. Did stocks on it do better than any other stock?",
];

const CAN = [
  ["List scans", "Every ready-made scan, its exact rule and how many stocks pass now."],
  ["Run a scan", "The stocks on one list, and what happened after it in the past."],
  ["Stock summary", "Eight plain checks, the strength rating, the scans a stock passes, and its latest earnings call in short."],
  ["Find stocks", "The full screener, by filter."],
];

export default function ConnectPage() {
  return (
    <main className="max-w-3xl">
      <div className="page-head">
        <h1 className="t-hero">Use Stockaar inside your AI assistant</h1>
        <p className="mt-1 text-sm t-mid">Ask Claude, ChatGPT or any assistant that supports MCP about Indian stocks, and it can look up Stockaar&apos;s scans instead of guessing.</p>
      </div>
      <h2 className="t-h2">Add this address</h2>
      <div className="mt-3"><CopyText text={`${siteUrl()}/api/mcp`} /></div>
      <p className="mt-3 text-sm leading-relaxed t-mid">In your assistant&apos;s settings, look for connectors, then add a custom connector and paste the address. It is free, needs no account, and can only read. Some assistants offer custom connectors on paid plans only.</p>

      <h2 className="mt-10 t-h2">Then ask</h2>
      <ul className="mt-3 border-t border-border">
        {ASK.map((q) => <li key={q} className="border-b border-hairline py-2.5 text-sm">{q}</li>)}
      </ul>

      <h2 className="mt-10 t-h2">What it can look up</h2>
      <dl className="mt-3 border-t border-border">
        {CAN.map(([name, what]) => (
          <div key={name} className="grid gap-x-6 border-b border-hairline py-2.5 text-sm sm:grid-cols-[150px_1fr]"><dt className="font-medium">{name}</dt><dd className="t-mid">{what}</dd></div>
        ))}
      </dl>
      <p className="mt-8 text-sm leading-relaxed t-muted">Your assistant sends Stockaar only the lookup it needs, such as a company name or a filter. Assistants can still make mistakes, so open the link it gives you and check. Nothing here is investment advice.</p>
    </main>
  );
}
