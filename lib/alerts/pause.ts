import type { SupabaseClient } from "@supabase/supabase-js";
import type { TriggerKind } from "./schema";

// An alert that has told something is quiet for six hours, or a price that stays past its level would be
// told every quarter of an hour. What moves with the market and what is read are quiet each on their own:
// news from the night must not hold back a price, nor a price the results of that evening.

export type Side = "market" | "reading";
export const sideOf = (kind: TriggerKind): Side => (kind === "news" || kind === "filing" ? "reading" : "market");

/** Six hours. Two minutes short, or the run that comes six hours later would be a moment too early. */
const PAUSE_MS = (6 * 60 - 2) * 60_000;

/**
 * Which sides of each alert are quiet now. Not in the map: neither. Null: it could not be read, so that alert
 * is left for the next run. One question for the whole run, and none at all if nothing was told in six hours.
 */
export async function pausesNow(admin: SupabaseClient, alerts: { id: string; last_notified_at: string | null }[]): Promise<Map<string, Set<Side> | null>> {
  const since = Date.now() - PAUSE_MS, pauses = new Map<string, Set<Side> | null>();
  const ids = alerts.filter((a) => a.last_notified_at && Date.parse(a.last_notified_at) > since).map((a) => a.id);
  // A hundred to a question, or its address grows too long.
  const lots = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, (i + 1) * 100));
  await Promise.all(lots.map(async (lot) => {
    const { data, error } = await admin.from("alert_notifications").select("alert_id, kind").eq("suppressed", false).gte("sent_at", new Date(since).toISOString()).in("alert_id", lot);
    if (error) console.error("[cron:smart-alerts] what is in its pause", error.code);
    for (const id of lot) {
      const told = data?.filter((n) => n.alert_id === id).map((n) => sideOf(n.kind));
      // Something went out, but the log could not be marked with what: both are quiet rather than one told twice.
      pauses.set(id, told ? new Set<Side>(told.length > 0 ? told : ["market", "reading"]) : null);
    }
  }));
  return pauses;
}
