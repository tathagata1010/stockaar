import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/Header";

/** One header for the app, marketing pages and landing page. */
export async function SiteHeader() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  return <Header email={session?.user?.email ?? null} />;
}
