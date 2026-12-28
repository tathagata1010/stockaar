import { NextResponse } from "next/server";
import { failed, isId, NOT_FOUND } from "@/lib/api";
import { requireUser } from "@/lib/auth/user";
import { PatchAlertBodySchema } from "@/lib/alerts/schema";

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const me = await requireUser(req);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  const { id } = await props.params;
  if (!isId(id)) return NOT_FOUND();

  const { error } = await supabase.from("alerts").delete().eq("id", id).eq("user_id", user.id);
  if (error) return failed("alerts:delete", error);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const me = await requireUser(req);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  const { id } = await props.params;
  if (!isId(id)) return NOT_FOUND();

  const parsed = PatchAlertBodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "invalid input" }, { status: 400 });
  }

  const update: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) update.status = parsed.data.status;
  if (parsed.data.label !== undefined) update.label = parsed.data.label;
  if (parsed.data.triggers !== undefined) {
    update.triggers = parsed.data.triggers;
    update.condition = parsed.data.triggers.price?.condition ?? null;
    update.target_price = parsed.data.triggers.price?.target ?? null;
  }
  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "no fields to update" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("alerts")
    .update(update)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id, symbol, exchange, label, triggers, status, last_notified_at, created_at")
    .maybeSingle();

  if (error?.hint === "plan_limit") return NextResponse.json({ error: "You are at your limit of active alerts. Pause one first." }, { status: 403 });
  if (error) return failed("alerts:update", error);
  if (!data) return NOT_FOUND();
  return NextResponse.json({ data });
}
