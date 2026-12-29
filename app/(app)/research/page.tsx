import { Disclaimer } from "@/components/Disclaimer";
import { AgentPanel } from "@/components/agent/AgentPanel";
import { pageUser } from "@/lib/auth/user";

export const dynamic = "force-dynamic";

export default async function ResearchPage() {
  await pageUser("/research");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-hero">Research Agent</h1>
        <p className="mt-1 text-sm t-mid">
          Ask about any Indian stock. Pulls fresh news, filings, guidance, FII/DII flows,
          fundamentals, and peer comps — with citations.
        </p>
      </div>
      <AgentPanel />
      <Disclaimer />
    </div>
  );
}
