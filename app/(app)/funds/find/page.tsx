import { Finder } from "@/components/funds/Finder";
import { FundNote } from "@/components/funds/bits";
import { PageFooter } from "@/components/PageFooter";
import { getFundBook } from "@/lib/funds/data";
import { preview } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata = preview({
  title: "Mutual Fund Screener: Filter by Return, Cost, Size and Index",
  description: "Search and sort every mutual fund in India by 1, 3, 5 and 10-year return, yearly charge, size, kind, fund house or the index it follows. Free, no login.",
  alternates: { canonical: "/funds/find" },
});
export default async function FindPage() {
  const book = await getFundBook();
  return (
    <main>
      <div className="page-head !mb-4"><h1 className="t-hero">Find a fund</h1><p className="mt-1 text-sm t-mid">All {book.funds.length.toLocaleString("en-IN")} of them. A list is a place to start, not a suggestion.</p></div>
      <Finder />
      <FundNote day={book.day} costsOn={book.costsOn} />
      <PageFooter page="fund-list" />
    </main>
  );
}
