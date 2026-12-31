import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getIssues } from "@/lib/ipo-data";
import { LAST, rowsOf, statusSays, tally } from "@/lib/ipo-view";

/** What is going on with new listings, in two lines, and the way to the rest. */
export async function IpoTeaser() {
  const file = await getIssues(), t = tally(rowsOf(file, "main").slice(0, LAST));
  return (
    <Link href="/ipos" className="card group block p-4 sm:p-6">
      <h2 className="t-h2">IPO corner</h2>
      <p className="mt-1 text-sm t-mid">{statusSays(file, Date.now())}</p>
      {t.n > 0 && (
        <>
          <p className="mt-4 text-xl font-semibold leading-snug tracking-tight">{t.one} of the last {t.n} rose on day one. Today, {t.now} are above the price people paid.</p>
          <span aria-hidden className="mt-3 flex h-3 max-w-xl gap-0.5 overflow-hidden rounded-full"><span className="bar-in bg-accent" style={{ flexGrow: t.now }} /><span className="bar-in bg-danger" style={{ flexGrow: t.n - t.now }} /></span>
        </>
      )}
      <span className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium underline underline-offset-4">Open the IPO corner <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
    </Link>
  );
}
