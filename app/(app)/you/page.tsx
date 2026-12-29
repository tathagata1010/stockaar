import type { Metadata } from "next";
import { PageFooter } from "@/components/PageFooter";
import { You } from "@/components/you/You";
import { preview } from "@/lib/seo";

export const metadata: Metadata = preview({
  title: "Made for You: Stocks Like the Ones You Look At",
  description: "Open a few companies and see what they have in common, then find others like them among 750 NSE stocks. Pick blind between two unnamed companies. Free, no login, and it stays on your device.",
  alternates: { canonical: "/you" },
});

/** The same page for everyone. What it shows is worked out in the visitor's own browser (components/you). */
export default function YouPage() {
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Made for you</h1>
        <p className="mt-1 text-sm t-mid">What the companies you open have in common, and others like them.</p>
      </div>
      <You />
      <PageFooter page="you" />
    </main>
  );
}
