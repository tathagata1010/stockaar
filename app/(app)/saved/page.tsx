import type { Metadata } from "next";
import { PageFooter } from "@/components/PageFooter";
import { SavedList } from "@/components/saved/SavedList";
import { preview } from "@/lib/seo";

// The watchlist for people without an account. The page is the same for everyone: the list itself
// is in the visitor's own browser (components/saved/store.ts).
export const metadata: Metadata = preview({ title: "Watchlist", description: "Follow Indian companies with no account. The list stays on your own phone.", alternates: { canonical: "/saved" }, robots: { index: false, follow: true } });

export default function SavedPage() {
  return (
    <main>
      <div className="page-head !mb-4">
        <h1 className="t-hero">Watchlist</h1>
        <p className="mt-1 text-sm t-mid">Kept on this device only. We never see it.</p>
      </div>
      <SavedList />
      <PageFooter page="watchlist" />
    </main>
  );
}
