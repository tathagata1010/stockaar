import { NextResponse } from "next/server";
import { allowed } from "@/lib/auth/limits";
import { requireUser } from "@/lib/auth/user";
import { clientIp } from "@/lib/doctor/rate-limit";
import { DEVICE_COLUMNS } from "@/lib/push/devices";

export const dynamic = "force-dynamic";

// Every table read here is limited to the caller's own rows by RLS.
const TABLES = [
  "profiles", "watchlist_items", "alerts", "alert_history", "alert_notifications",
  "portfolio_imports", "portfolio_diagnostics", "agent_threads", "agent_messages", "agent_actions", "push_devices",
] as const;

export async function GET(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  if (!(await allowed("export", { ip: clientIp(request), account: user.id }))) return NextResponse.json({ error: "Too many downloads. Try again in an hour." }, { status: 429 });

  const results = await Promise.all(TABLES.map((t) => supabase.from(t).select(t === "push_devices" ? DEVICE_COLUMNS : "*")));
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
