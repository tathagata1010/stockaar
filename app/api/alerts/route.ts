import { NextResponse } from "next/server";
import { failed } from "@/lib/api";
import { requireUser } from "@/lib/auth/user";
import { PLANS, type PlanId } from "@/lib/constants";
import { CreateAlertBodySchema } from "@/lib/alerts/schema";

export async function GET(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;

  const { data, error } = await supabase
    .from("alerts")
    .select("id, symbol, exchange, label, triggers, status, last_notified_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return failed("alerts:list", error);
  return NextResponse.json({ data });
}

export async function POST(request: Request) {
  const me = await requireUser(request);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;

  const parsed = CreateAlertBodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "invalid input" }, { status: 400 });
  }

  const [{ data: profile }, { count }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("user_id", user.id).single(),
    supabase.from("alerts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "active"),
  ]);

  const plan = (profile?.plan ?? "free") as PlanId;
  const max = PLANS[plan].maxAlerts;
  if ((count ?? 0) >= max) {
    return NextResponse.json(
      { error: `Alert limit reached (${max}). Remove one to add another.` },
      { status: 403 },
    );
  }

  const { symbol, exchange, label, triggers } = parsed.data;

  // Keep legacy condition + target_price columns populated when a price trigger
  // exists — old downstream code reading the table directly still works.
  const legacyPriceCols = triggers.price
    ? { condition: triggers.price.condition, target_price: triggers.price.target }
    : { condition: null, target_price: null };

  const { data, error } = await supabase
    .from("alerts")
    .insert({
      user_id: user.id,
      symbol,
      exchange,
      label: label ?? null,
      triggers,
      ...legacyPriceCols,
    })
    .select("id, symbol, exchange, label, triggers, status, last_notified_at, created_at")
    .single();

  if (error) {
    if (error.hint === "plan_limit") return NextResponse.json({ error: `Alert limit reached (${max}). Remove one to add another.` }, { status: 403 });
    return failed("alerts:insert", error);
  }
  return NextResponse.json({ data });
}
