import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Every table read here is limited to the caller's own rows by RLS.
const TABLES = [
  "profiles", "watchlist_items", "alerts", "alert_history", "alert_notifications",
  "portfolio_imports", "portfolio_diagnostics", "agent_threads", "agent_messages", "agent_actions",
] as const;

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const results = await Promise.all(TABLES.map((t) => supabase.from(t).select("*")));
  // Say so when a table could not be read, rather than handing over a silently partial export.
  const incomplete = TABLES.filter((_, i) => results[i].error);
  const data = Object.fromEntries(TABLES.map((t, i) => [t, results[i].data ?? []]));

  return new NextResponse(
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        account: { id: user.id, email: user.email, createdAt: user.created_at },
        incomplete,
        ...data,
      },
      null,
      2,
    ),
    {
      headers: {
        "content-type": "application/json",
        "content-disposition": 'attachment; filename="bazaardots-data.json"',
        "cache-control": "no-store",
      },
    },
  );
}
