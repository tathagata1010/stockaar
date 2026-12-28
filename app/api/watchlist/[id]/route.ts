import { NextResponse } from "next/server";
import { failed, isId, NOT_FOUND } from "@/lib/api";
import { requireUser } from "@/lib/auth/user";

export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const me = await requireUser(req);
  if (me instanceof NextResponse) return me;
  const { supabase, user } = me;
  const { id } = await props.params;
  if (!isId(id)) return NOT_FOUND();

  const { error } = await supabase.from("watchlist_items").delete().eq("id", id).eq("user_id", user.id);
  if (error) return failed("watchlist:delete", error);
  return NextResponse.json({ ok: true });
}
