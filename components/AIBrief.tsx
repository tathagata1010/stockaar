import { ChevronDown } from "lucide-react";
import { ExpandableText } from "@/components/ui/ExpandableText";
import { Panel } from "@/components/ui/Panel";
import type { AIBrief as AIBriefType } from "@/lib/ai-brief";
import { cn } from "@/lib/utils";

function timeAgo(ts: number): string {
  const mins = Math.floor((Date.now() - ts) / 60_000), hours = Math.floor(mins / 60), days = Math.floor(hours / 24);
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  return mins < 60 ? say(Math.max(1, mins), "minute") : hours < 24 ? say(hours, "hour") : say(days, "day");
}

/**
 * The AI summary in one card: what is going on, the points for and against, and what is next.
 * It leaves out figures the page already shows from the filings, and the prices a model would
 * make up for the future: "Try your own numbers" does that with the reader's own assumptions.
 */
export function AIBrief({ brief }: { brief: AIBriefType | null }) {
  if (!brief) return <Panel title="AI summary"><p className="text-sm t-muted">There is no summary for this stock right now.</p></Panel>;
  const fit = brief.investorFit ?? { value: 0, growth: 0, dividend: 0, momentum: 0 };
  const scored = fit.value + fit.growth + fit.dividend + fit.momentum > 0;
  const styles = [["Value", fit.value, "Cheap against profit and assets"], ["Growth", fit.growth, "Sales and profit rising fast"], ["Income", fit.dividend, "Steady dividends"], ["Momentum", fit.momentum, "Price already moving"]] as const;
  return (
    <Panel title="AI summary" lead={`Written by AI from recent news and reported figures, ${timeAgo(brief.generatedAt)}. It can be wrong.`} aside={brief.riskLevel && <span className="chip">{brief.riskLevel} risk</span>} note="For informational purposes only. Not investment advice.">
      <div className="space-y-5 text-sm">
        {brief.summary && <ExpandableText lines={4} className="text-[15px] leading-relaxed">{brief.summary}</ExpandableText>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Points title="In its favour" points={brief.bullPoints} tone="bg-d1" />
          <Points title="Against it" points={brief.bearPoints} tone="bg-d2" />
        </div>
        {brief.takeaway && <p className="rounded-lg bg-bg-2 p-3"><span className="font-semibold">Watch next.</span> {brief.takeaway}</p>}
        {(brief.latestUpdate || brief.catalysts?.length || brief.moat || scored) && (
          <details className="fold group/more border-t border-hairline">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 pt-3 font-medium [&::-webkit-details-marker]:hidden">What is coming up, and which style it suits<ChevronDown aria-hidden className="h-5 w-5 shrink-0 t-muted transition-transform duration-200 group-open/more:rotate-180" /></summary>
            <div className="space-y-5 pt-4">
              {brief.latestUpdate && <div><h4 className="font-semibold">Latest</h4><p className="mt-1 leading-relaxed t-mid">{brief.latestUpdate}</p></div>}
              <Points title="Coming up" points={brief.catalysts} tone="bg-border-strong" />
              {brief.moat && <div><h4 className="font-semibold">What protects the business</h4><p className="mt-1 t-mid">{brief.moat}</p></div>}
              {scored && (
                <div>
                  <h4 className="font-semibold">Which style it suits</h4>
                  <ul className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                    {styles.map(([name, score, means]) => (
                      <li key={name}>
                        <span className="flex justify-between gap-2"><span>{name} <span className="text-xs t-muted">{means}</span></span><span className="tabular-nums">{score}</span></span>
                        <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-bg-2"><span className="bar-in block h-full rounded-full bg-d1" style={{ width: `${Math.max(2, Math.min(100, score))}%` }} /></span>
                      </li>
                    ))}
                  </ul>
            </div>
        )}
          </div>
          </details>
        )}
      </div>
    </Panel>
  );
}

function Points({ title, points, tone }: { title: string; points?: string[]; tone: string }) {
  if (!points?.length) return null;
  return (
    <div>
      <h4 className="font-semibold">{title}</h4>
      <ul className="mt-1.5 space-y-1.5">
        {points.map((p) => <li key={p} className="flex items-start gap-2 t-mid"><span aria-hidden className={cn("mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full", tone)} />{p}</li>)}
      </ul>
    </div>
  );
}
