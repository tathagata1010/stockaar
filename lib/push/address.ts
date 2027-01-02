// What a device's address may look like, and what to call the device. Only rules, so they can be tested.
// The address comes from a browser, and our server later sends to it. Anyone can hand us any address,
// or put one in the database with their own login, so it is checked here both when it is saved and
// again before every message.

/** As many as the database allows one person (take_push_device in migration 0047). */
export const MAX_DEVICES = 10;

/** The services browsers use: Google for Chrome, Edge on Android, Samsung, Opera and Brave; then Mozilla, Apple and Microsoft. */
const HOSTS = ["fcm.googleapis.com", "jmt17.google.com", "updates.push.services.mozilla.com"];
/** Apple and Microsoft spread theirs over many names under one of their own. */
const UNDER = [".push.apple.com", ".notify.windows.com"];

/**
 * The address, when it belongs to a known push service, otherwise null. Connect to what this
 * returns, never to the text it came from: two ways of reading one address can name two hosts.
 */
export function pushAddress(raw: string): URL | null {
  if (raw.length > 1000 || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  // Browsers write it out in full. Anything that reads differently once parsed was made by hand.
  if (url.href !== raw || url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return null;
  return HOSTS.includes(url.hostname) || UNDER.some((u) => url.hostname.endsWith(u)) ? url : null;
}

/** "Chrome on Android": enough to tell one's own devices apart, and nothing finer. */
export function deviceName(ua: string): string {
  const on = /iphone/i.test(ua) ? "iPhone" : /ipad/i.test(ua) ? "iPad" : /android/i.test(ua) ? "Android" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "Mac" : /cros/i.test(ua) ? "Chromebook" : /linux/i.test(ua) ? "Linux" : null;
  const by = /edg(e|a|ios)?\//i.test(ua) ? "Edge" : /samsungbrowser/i.test(ua) ? "Samsung Internet" : /opr\/|opera/i.test(ua) ? "Opera" : /firefox|fxios/i.test(ua) ? "Firefox" : /chrome|crios/i.test(ua) ? "Chrome" : /safari/i.test(ua) ? "Safari" : null;
  // On an iPhone only the app on the home screen gets these, whichever browser added it.
  if (on === "iPhone" || on === "iPad") return on;
  return by && on ? `${by} on ${on}` : by ?? on ?? "A browser";
}
