import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Deck } from "@/components/today/Deck";
import { Mix } from "@/components/today/Mix";
import { cn } from "@/lib/utils";

/** Today's cards on the home page. Where there is room, what they are learning is shown beside them. */
export function HomeDeck({ className }: { className?: string }) {
  return (
    <section aria-labelledby="cards" className={cn("grid grid-cols-1 gap-x-14 lg:grid-cols-[430px_minmax(0,1fr)] lg:items-center", className)}>
      <div className="min-w-0 lg:order-2 lg:max-w-lg">
        <h2 id="cards" className="t-hero">What would you guess?</h2>
        <p className="mt-1.5 text-sm leading-relaxed t-mid sm:text-base">Eight quick cards a day on companies, funds and your own money.<span className="max-lg:hidden"> Each answer decides what comes next, so by tomorrow they are more yours.</span></p>
        <Mix title="What the next ones lean to" className="mt-7 max-lg:hidden" />
        <Link href="/today#learnt" className="group mt-6 inline-flex items-center gap-1.5 text-sm font-medium max-lg:hidden">See and correct what it has learnt<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>
      </div>
      <Deck className="mt-4 min-w-0 lg:mt-0" />
    </section>
  );
}
