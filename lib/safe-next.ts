const HERE = "https://here.invalid";

/** Only pages of this site are valid places to go after a login (blocks open redirects). */
export function safeNext(raw: unknown, fallback = "/watchlist"): string {
  if (typeof raw !== "string" || raw.length > 500 || !/^\/(?![/\\])/.test(raw) || /[\\\u0000-\u001f]/.test(raw)) return fallback;
  let url: URL;
  try { url = new URL(raw, HERE); } catch { return fallback; }
  // "/.//evil.com" and the like tidy up to a path that starts with two slashes, which a browser reads as another site.
  if (url.origin !== HERE || url.pathname.startsWith("//")) return fallback;
  // An API is not a page, and going back to a login page after logging in is a circle.
  if (/^\/api(\/|$)/.test(url.pathname) || (/^\/auth(\/|$)/.test(url.pathname) && url.pathname !== "/auth/reset")) return fallback;
  return url.pathname + url.search + url.hash;
}

export const NEXT_COOKIE = "post_login_next";
/** The email just used to sign up, for the "send it again" button. */
export const PENDING_COOKIE = "pending_email";
