import type { Phone } from "@/lib/install";

// What to offer on the device somebody is holding. Only rules, so they can be tested.

export type Around = { phone: Phone; /** Opened from the home screen rather than in a browser. */ installed: boolean; /** The browser has the parts this needs. */ able: boolean; permission: NotificationPermission | null };
/**
 * "ask": a tap turns it on. "home": an iPhone, where the site has to be on the home screen first.
 * "elsewhere": the built-in browser of another app. "blocked": its owner said no earlier, and only
 * they can undo that. "never": this browser cannot.
 */
export type Can = "ask" | "home" | "elsewhere" | "blocked" | "old" | "never";
export function canPush({ phone, installed, able, permission }: Around): Can {
  if (phone.os === "ios" && !installed) return "home";
  if (!able) return phone.os === "ios" ? "old" : phone.inside ? "elsewhere" : "never";
  return permission === "denied" ? "blocked" : "ask";
}
