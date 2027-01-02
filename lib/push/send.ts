import type { SupabaseClient } from "@supabase/supabase-js";
import { generateRequestDetails } from "web-push";
import { publicPost } from "@/lib/net/public-fetch";
import { siteUrl } from "@/lib/seo";
import { pushAddress } from "./address";
import type { Note } from "./words";

// Sends to phones and computers through the free service each browser maker runs (Web Push). The
// message is sealed for one device, so those services pass it on without being able to read it.
// This is the only file that sends one.

/** Our pair of keys, or null while they are not set: then nothing about this shows anywhere. */
export function pushKeys(): { publicKey: string; privateKey: string } | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY;
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

export type Device = { endpoint: string; p256dh: string; auth: string };
/** "gone": the service says this device no longer takes messages, so its address can be forgotten. */
export type Outcome = "sent" | "gone" | "failed";

/** A price that was true this morning is no news tonight, and the email is there by then. */
const KEEP_SECONDS = 6 * 60 * 60;

export async function pushTo(device: Device, note: Note, post: typeof publicPost = publicPost): Promise<Outcome> {
  const keys = pushKeys(), to = pushAddress(device.endpoint);
  if (!keys || !to) return "failed";
  try {
    const { headers, body } = generateRequestDetails({ endpoint: to.href, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(note), {
      // The service may want to reach whoever sends. Apple refuses a message without a proper address here.
      vapidDetails: { subject: siteUrl().replace(/^http:/, "https:"), ...keys },
      TTL: KEEP_SECONDS,
      // Otherwise a sleeping phone may hold it back for an hour.
      urgency: "high",
      // While the phone is off, a newer message about the same alert takes the place of the older one.
      topic: note.tag.replace(/[^A-Za-z0-9]/g, "").slice(0, 32) || undefined,
    });
    const status = await post(to, Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, String(v)])), body as Buffer, 8_000);
    if (status >= 200 && status < 300) return "sent";
    if (status === 404 || status === 410) return "gone";
    // The host is one of five known names and says nothing about whose device it is.
    console.error("[push]", to.hostname, status);
  } catch (e) {
    console.error("[push]", to.hostname, (e as Error).name);
  }
  return "failed";
}

/** To every device this person turned on. Gives back how many took it, and forgets those that are gone. For jobs: needs the service role. */
export async function pushToPerson(admin: SupabaseClient, userId: string, note: Note, post?: typeof publicPost): Promise<number> {
  if (!pushKeys()) return 0;
  const { data, error } = await admin.from("push_devices").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  if (error) { console.error("[push:devices]", error.code); return 0; }
  const went = await Promise.all((data as (Device & { id: string })[]).map(async (d) => {
    const how = await pushTo(d, note, post);
    if (how === "gone") {
      const { error } = await admin.from("push_devices").delete().eq("id", d.id);
      if (error) console.error("[push:forget]", error.code);
    }
    return how;
  }));
  return went.filter((how) => how === "sent").length;
}
