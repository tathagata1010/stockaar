import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NavProgress } from "@/components/NavProgress";
import { PageTransition } from "@/components/anim/PageTransition";
import { Toaster } from "@/components/Toaster";
import { AgentFab } from "@/components/agent/AgentFab";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  // Market pages are public; personal routes are gated in lib/supabase/middleware.ts.
  const email = session?.user?.email ?? null;
  const showAgent = !!session?.user || process.env.NODE_ENV !== "production";

  return (
    <div className="min-h-screen pb-16 lg:pb-0" style={{ ["--app-sticky-top" as string]: "56px" }}>
      <Suspense fallback={null}><NavProgress /></Suspense>
      <Header email={email} />
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
        <PageTransition>{children}</PageTransition>
      </div>
      <Footer />
      <Toaster />
      {showAgent && <AgentFab />}
    </div>
  );
}
