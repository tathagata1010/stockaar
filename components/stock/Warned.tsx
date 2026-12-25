import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { FLAGS, SERIOUS, stageWords } from "@/lib/exchange-watch";
import { getWatch } from "@/lib/futures-days";
import { dateOf } from "@/lib/market-view";

/** Shown at the head of a stock's page when NSE has the share under extra watch. Nothing at all for the rest. */
export async function Warned({ symbol }: { symbol: string }) {
  const file = await getWatch(), list = [...(file.rows[symbol] ?? [])].sort((a, b) => SERIOUS.indexOf(a.f) - SERIOUS.indexOf(b.f));
  if (!list.length) return null;
  return (
    <details className="group mt-3 rounded-lg border border-warning/40 bg-warning/10 text-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 px-3 py-2 [&::-webkit-details-marker]:hidden">
        <TriangleAlert aria-hidden className="h-4 w-4 shrink-0 text-warning" />
        <span className="min-w-0 flex-1 font-medium">{[...new Set(list.map((x) => FLAGS[x.f].short))].join(", ")}</span>
        <span className="shrink-0 underline underline-offset-4 group-open:hidden">What it means</span>
      </summary>
      <div className="space-y-2.5 border-t border-warning/30 px-3 py-3">
        {list.map((x) => (
          <p key={x.f}><strong className="font-semibold">{FLAGS[x.f].name}{stageWords(x) && `, ${stageWords(x)}`}.</strong> {FLAGS[x.f].means} <span className="t-muted">{x.since === file.from ? `Already there on ${dateOf(x.since)}, the first list we kept.` : `Since ${dateOf(x.since)}.`}</span></p>
        ))}
        <p className="t-muted">From NSE&rsquo;s list of {dateOf(file.day)}. <Link href="/warnings" className="underline underline-offset-4">Every share it is watching</Link></p>
      </div>
    </details>
  );
}
