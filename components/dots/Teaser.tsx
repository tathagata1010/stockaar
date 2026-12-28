import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { StockLogo } from "@/components/StockLogo";
import { getPair } from "@/lib/links-data";
import { indianDay } from "@/lib/riddle";
import { cn } from "@/lib/utils";

/** Today's two companies with the way between them still empty. The question is the invitation. */
export async function DotsTeaser({ className }: { className?: string }) {
  const p = await getPair(indianDay()).catch(() => null);
  if (!p) return null;
  return (
    <Link href="/dots" className={cn("card group block p-4 sm:p-6", className)}>
      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="t-h2">Can you connect {p.from.n} to {p.to.n}?</span>
        <span className="text-sm t-muted">Today&rsquo;s puzzle</span>
      </span>
      <span aria-hidden className="mt-5 flex items-center">
        <span className="chain-stop shrink-0"><StockLogo symbol={p.from.s} size="lg" className="outline outline-2 outline-offset-2 outline-mark" /></span>
        {Array.from({ length: p.best }, (_, i) => (
          <span key={i} className="contents">
            <span className="flex min-w-4 flex-1 items-center justify-evenly px-1">{[0, 1, 2, 3].map((k) => <span key={k} className={cn("dot-in h-1 w-1 rounded-full bg-mark", k > 1 && "max-sm:hidden")} style={{ animationDelay: `${300 + (i * 5 + k) * 90}ms` }} />)}</span>
            {i < p.best - 1 && <span className="dot-in grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-dashed border-border-strong text-sm font-medium t-muted sm:h-10 sm:w-10" style={{ animationDelay: `${300 + (i * 5 + 4) * 90}ms` }}>?</span>}
          </span>
        ))}
        <span className="chain-stop shrink-0" style={{ animationDelay: `${300 + p.best * 450}ms` }}><StockLogo symbol={p.to.s} size="lg" className="outline outline-2 outline-offset-2 outline-mark" /></span>
      </span>
      <span className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
        <span className="t-mid">Shared owners, groups and trades tie them together, in {p.best} links.</span>
        <span className="inline-flex items-center gap-1 font-medium">Find the way<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
      </span>
    </Link>
  );
}
