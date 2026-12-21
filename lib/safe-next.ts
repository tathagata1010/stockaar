/** Only same-site absolute paths are valid post-login destinations (blocks open redirects). */
export function safeNext(raw: unknown, fallback = "/watchlist"): string {
  if (typeof raw !== "string" || !/^\/(?![/\\])/.test(raw) || /[\\\u0000-\u001f]/.test(raw)) return fallback;
  return raw;
}

export const NEXT_COOKIE = "post_login_next";
