import type { Metadata } from "next";
import { PageFooter } from "@/components/PageFooter";
import { Deck } from "@/components/today/Deck";
import { Learnt } from "@/components/today/Learnt";
import { preview } from "@/lib/seo";

export const metadata: Metadata = preview({
  title: "Today's Cards: Quick Guesses on Indian Companies, Funds and Money",
  description: "Eight quick cards a day. Guess how many funds beat their index, whose profit grew or what a home loan really costs, and watch a hundred dots show the answer. They learn what you like, on your own device.",
  alternates: { canonical: "/today" },
});

/** The same page for everyone. Which cards come up, and what is learnt from them, is worked out in the visitor's own browser. */
export default function TodayPage() {
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Today&apos;s cards</h1>
        <p className="mt-1 text-sm t-mid">Make a guess, see the answer. They learn what you like as you go.</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-x-10 gap-y-8 lg:grid-cols-[420px_minmax(0,1fr)]">
        <Deck className="min-w-0" />
        <Learnt />
      </div>
      <PageFooter page="today" />
    </main>
  );
}
