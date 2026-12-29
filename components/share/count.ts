"use client";

import { track } from "@vercel/analytics";
import { placeOf, PLACES, plainPath, type Place } from "@/lib/came";

const KEY = "stockaar:from:v1";
/** `trying`: has opened the sign-up page. `joined`: has been counted. */
type Kept = { from: Place; trying?: boolean; joined?: boolean };
const read = (): Kept | null => { try { const k = JSON.parse(localStorage.getItem(KEY) ?? "null"); return k && (PLACES as readonly string[]).includes(k.from) ? k : null; } catch { return null; } };
const keep = (k: Kept) => { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* private window */ } };

/** The channel that first brought this person. */
export const broughtBy = (): Place => read()?.from ?? "direct";
/** `what` is one of ours, and what goes with it a channel or a sort of page, never which company or whose. */
export const count = (what: "came" | "sent" | "joined" | "subscribed" | "paid" | "helped" | "missing" | "told" | "voted", more: Record<string, string> = {}) => track(what, { from: broughtBy(), ...more });

/** Once for each page load. */
export function arrive() {
  const from = placeOf(location.href, document.referrer), was = read();
  if (from) {
    if (!was) keep({ from });
    // Somebody who typed the address again is not a new arrival.
    if (!was || from !== "direct") track("came", { from, first: was ? "no" : "yes" });
  }
  const plain = plainPath(location.href);
  // Through the router, once it is ready, or it would put the old address back later.
  if (plain !== location.pathname + location.search) setTimeout(() => history.replaceState(null, "", plain + location.hash), 0);
}
export const trying = () => { const k = read() ?? { from: "direct" as Place }; if (!k.trying) keep({ ...k, trying: true }); };
/** Someone who went to sign up is now signed in. Logging in to an account made earlier is not counted. */
export function joined() {
  const k = read();
  if (!k?.trying || k.joined) return;
  keep({ ...k, joined: true });
  count("joined");
}
