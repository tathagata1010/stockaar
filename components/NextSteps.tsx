import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ExploreProgress } from "@/components/ExploreProgress";
import { FEATURES, NEXT, type PageId } from "@/lib/journeys";
import { cn } from "@/lib/utils";

/** The end of every page: three steps that follow from this one, then the "tried so far" meter. */
export function NextSteps({ page, className }: { page: PageId; className?: string }) {
  const steps = NEXT[page];
  return (
    <nav aria-label="Where to go next" className={cn("mt-12 border-t border-border pt-5", className)}>
      <h2 className="t-h3">Where to go next</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-3">
        {steps.map((s) => {
          const f = FEATURES.find((x) => x.id === s.to)!;
          return (
            <li key={s.to}>
              <Link href={f.href} className="group block h-full rounded-lg border border-border p-4 hover:bg-bg-2">
                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                  {f.label}
                  <ArrowRight className="h-4 w-4 shrink-0 t-muted transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-1 block text-sm t-mid">{s.why}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <ExploreProgress suggest={steps.map((s) => s.to)} />
    </nav>
  );
}
