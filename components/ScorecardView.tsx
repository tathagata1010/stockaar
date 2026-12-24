import { Panel } from "@/components/ui/Panel";
import type { Scorecard } from "@/lib/scorecard";
import { cn } from "@/lib/utils";

const wordFor = (score: number) => (score >= 80 ? "Excellent" : score >= 65 ? "Strong" : score >= 50 ? "Average" : score >= 35 ? "Weak" : "Poor");

/** Four scores as bars on one scale, with the first reason behind each. */
export function ScorecardView({ scorecard, id }: { scorecard: Scorecard; id?: string }) {
  const pillars = [scorecard.pillars.valuation, scorecard.pillars.growth, scorecard.pillars.quality, scorecard.pillars.momentum];
  return (
    <Panel id={id} title={`Our score: ${scorecard.composite} of 100`} lead={`${wordFor(scorecard.composite)} overall. The average of four scores, each worked out by fixed rules.`}>
      <ul className="space-y-4">
        {pillars.map((p) => (
          <li key={p.name}>
            <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium">{p.name}</span><span className="tabular-nums"><span className="font-semibold">{p.score}</span> <span className="t-muted">{wordFor(p.score)}</span></span></div>
            <div aria-hidden className="relative mt-1.5 h-2.5 rounded-full bg-bg-2">
              <span className={cn("bar-in absolute inset-y-0 left-0 rounded-full", p.score < 35 ? "bg-warning" : "bg-d1")} style={{ width: `${Math.max(2, p.score)}%` }} />
              <span className="absolute inset-y-[-2px] left-1/2 w-px bg-border-strong" />
            </div>
            {p.notes[0] && <p className="mt-1 t-caption">{p.notes[0]}</p>}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
