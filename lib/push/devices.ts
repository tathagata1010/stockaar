import type { SupabaseClient } from "@supabase/supabase-js";

/** What a person may see of their own devices. The address and its keys are closed to them too (migration 0047). */
export const DEVICE_COLUMNS = "id, name, created_at";

/** Ends notifications on every device of this person, with their own access. Gives back how many there were. */
export async function forgetDevices(supabase: SupabaseClient, userId: string): Promise<number> {
  const { data, error } = await supabase.from("push_devices").delete().eq("user_id", userId).select("id");
  if (error) console.error("[push:forget-all]", error.code);
  return data?.length ?? 0;
}
