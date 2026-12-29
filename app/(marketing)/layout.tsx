import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { NavProgress } from "@/components/NavProgress";
import { PageTransition } from "@/components/anim/PageTransition";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col pb-[calc(4rem+var(--safe-b))] lg:pb-0">
      <Suspense fallback={null}><NavProgress /></Suspense>
      <SiteHeader />
      <div id="page" tabIndex={-1} className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 outline-none sm:px-6">
        <PageTransition>{children}</PageTransition>
      </div>
      <Footer />
    </div>
  );
}
