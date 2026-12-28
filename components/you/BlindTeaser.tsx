import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { indianDay } from "@/lib/riddle";
import { blindPair, seedOf } from "@/lib/taste";
import { getFacts } from "@/lib/you-facts";
import { whole } from "@/lib/you-made";
import { cn } from "@/lib/utils";

/** Today's first pair without its names. It is the one that opens on the page behind it. */
export async function BlindTeaser({ className }: { className?: string }) {
  const f = await getFacts().catch(() => null), pair = f && blindPair(f, seedOf(indianDay()), new Set());
  if (!f || !pair) return null;
  const rows = [{ label: "Profit, latest quarter", v: pair.map((i) => f.ey[i]!), text: whole }, { label: "Price for ₹1 of profit", v: pair.map((i) => f.pe[i]!), text: (v: number) => `₹${v.toFixed(0)}` }];
  return (
    <Link href="/you#blind" className={cn("card group flex flex-col p-4 sm:p-6", className)}>
      <span className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="t-h2">Which one would you pick, without the names?</span><span className="text-sm t-muted">Five a day</span></span>
      <span className="mt-4 flex flex-1 items-center gap-2.5 sm:gap-4">
        {["border-d1 text-d1", "border-d2 text-d2"].map((tone, j) => <span key={tone} aria-hidden className={cn("chain-stop grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-dashed text-lg sm:h-12 sm:w-12 sm:text-xl font-semibold", tone, j && "order-last")} style={{ animationDelay: `${j * 250}ms` }}>?</span>)}
        <span className="min-w-0 flex-1 space-y-2.5">
          {rows.map(({ label, v, text }, k) => {
            const top = Math.max(...v.map(Math.abs));
            return (
              <span key={label} className="block">
                <span className="block text-center text-xs t-muted">{label}</span>
                <span className="mt-1 grid grid-cols-2 gap-1.5 text-sm font-semibold tabular-nums">
                  {v.map((x, j) => (
                    <span key={j} className={cn("flex items-center gap-2", j === 0 && "flex-row-reverse")}>
                      <span aria-hidden className="h-2.5 min-w-0 flex-1"><span className={cn("bar-in block h-full", j ? "rounded-r-[4px] bg-d2" : "from-right ml-auto rounded-l-[4px] bg-d1", x < 0 && "opacity-35")} style={{ width: `${Math.max(4, (Math.abs(x) / top) * 100)}%`, ["--i" as string]: k * 3 }} /></span>
                      <span className={cn("w-11 shrink-0", j ? "text-right" : "text-left")}>{text(x)}</span>
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
        </span>
      </span>
      <span className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm"><span className="t-mid">Then see who they are, and what your picks say about you.</span><span className="inline-flex items-center gap-1 font-medium">Pick one<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span></span>
    </Link>
  );
}
