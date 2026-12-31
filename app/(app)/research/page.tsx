import { Disclaimer } from "@/components/Disclaimer";
import { AgentPanel } from "@/components/agent/AgentPanel";
import { pageUser } from "@/lib/auth/user";

export const dynamic = "force-dynamic";

export default async function ResearchPage() {
  await pageUser("/research");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-hero">Research assistant</h1>
        <p className="mt-1 text-sm t-mid">
          Ask in your own words, and check any answer at its source.
        </p>
      </div>
      <AgentPanel />
      <Disclaimer />
    </div>
  );
}
