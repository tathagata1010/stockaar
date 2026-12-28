import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getFundBook } from "@/lib/funds/data";
import { ahead, groupList } from "@/lib/funds/view";
import { cn } from "@/lib/utils";

/** A hundred dots for all share funds: the ones that beat their index, and the ones that did not. */
export async function FundTeaser({ className }: { className?: string }) {
  const book = await getFundBook().catch(() => null), shares = book ? groupList(book, "shares") : [], five = ahead(shares, 5), regular = shares.filter((f) => f.r && f.yr[2] !== null && f.yb[2] !== null);
  if (!book || !five.of) return null;
  const won = Math.round((five.ahead / five.of) * 100), plain = Math.round((regular.filter((f) => f.yr[2]! > f.yb[2]!).length / regular.length) * 100);
  return (
    <Link href="/funds#kinds" className={cn("card group flex flex-col p-4 sm:p-6", className)}>
      <span className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="t-h2">Did the fund beat its index?</span><span className="text-sm t-muted">{book.funds.length.toLocaleString("en-IN")} funds</span></span>
      <span className="mt-4 flex flex-1 flex-col justify-center gap-4 sm:flex-row sm:items-center">
        <span aria-hidden className="grid shrink-0 gap-[5px] max-sm:[grid-template-columns:repeat(20,minmax(0,1fr))] sm:w-[190px] sm:grid-cols-10">{Array.from({ length: 100 }, (_, i) => <span key={i} className={cn("dot-in aspect-square rounded-full", i < won ? "bg-accent" : "bg-danger")} style={{ animationDelay: `${i * 7}ms` }} />)}</span>
        <span className="text-[15px] leading-relaxed"><b className="font-semibold">{won} of every 100</b> share funds did, over five years, in the direct plan. In the regular plan, the one distributors sell, {plain} did.</span>
      </span>
      <span className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm"><span className="t-mid">See what a SIP really made in any of them.</span><span className="inline-flex items-center gap-1 font-medium">Look up a fund<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span></span>
    </Link>
  );
}
