import { NextResponse } from "next/server";
import { failed } from "@/lib/api";
import { z } from "zod";
import { requireUser } from "@/lib/auth/user";
import { PLANS, type PlanId } from "@/lib/constants";

const addSchema = z.object({
  symbol: z.string().trim().toUpperCase().min(1).max(20),
  exchange: z.enum(["NSE", "BSE"]).default("NSE"),
});

/** The symbols on the reader's list, for the buttons on stock pages. */
export async function GET(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { data, error } = await me.supabase.from("watchlist_items").select("symbol, exchange").eq("user_id", me.user.id);
  if (error) return failed("watchlist:list", error);
  return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;

  const parsed = addSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "invalid input" }, { status: 400 });

  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("user_id", user.id).single(),
    supabase.from("watchlist_items").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);

  const plan = (profile?.plan ?? "free") as PlanId;
  const max = PLANS[plan].maxWatchlistItems;
  if ((count ?? 0) >= max) {
    return NextResponse.json(
      { error: `Watchlist full (${max} stocks). Remove one to add another.` },
      { status: 403 },
    );
  }

  const { data, error } = await supabase
    .from("watchlist_items")
    .insert({ user_id: user.id, symbol: parsed.data.symbol, exchange: parsed.data.exchange })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") return NextResponse.json({ error: "Already in watchlist" }, { status: 409 });
    if (error.hint === "plan_limit") return NextResponse.json({ error: `Watchlist full (${max} stocks). Remove one to add another.` }, { status: 403 });
    return failed("watchlist:insert", error);
  }
  return NextResponse.json({ data });
}
