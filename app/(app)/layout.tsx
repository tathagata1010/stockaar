import { Suspense } from "react";
import { UseTracker } from "@/components/desk/UseTracker";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NavProgress } from "@/components/NavProgress";
import { PageTransition } from "@/components/anim/PageTransition";
import { Toaster } from "@/components/Toaster";
import { AgentFab } from "@/components/agent/AgentFab";

// No session is read here: it would make every page render afresh on every visit. The
// header and the assistant button read it in the browser. Personal routes are still
// gated in lib/supabase/middleware.ts, and their pages check the user themselves.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen pb-[calc(4rem+var(--safe-b))] lg:pb-0" style={{ ["--app-sticky-top" as string]: "56px" }}>
      <Suspense fallback={null}><NavProgress /></Suspense>
      <Header />
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
        <PageTransition>{children}</PageTransition>
      </div>
      <Footer />
      <Toaster />
      <AgentFab />
      <UseTracker />
    </div>
  );
}
