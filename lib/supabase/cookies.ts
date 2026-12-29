import type { CookieOptions } from "@supabase/ssr";

// The session cookie, in one place. Scripts on the page cannot read it (httpOnly), it only
// travels over HTTPS (secure), other sites cannot make the browser send it along with a
// change (sameSite), and the "__Host-" name makes the browser refuse a copy set by anyone else.
// Because the page cannot read it, only the server talks to Supabase.
const LIVE = process.env.NODE_ENV === "production";
const prefix = LIVE ? "__Host-" : "";

export const SESSION_NAME = `${prefix}bd-session`;
/** Says that someone is signed in and nothing else, so a page knows whether /api/me is worth asking. */
export const SIGNED_IN_NAME = `${prefix}bd-in`;

/** A browser that does not come back for this long has to log in again. Each visit starts it afresh. */
const IDLE_SEC = 30 * 86_400;

export const SESSION_COOKIE = { name: SESSION_NAME, httpOnly: true, secure: LIVE, sameSite: "lax", path: "/", maxAge: IDLE_SEC } as const;

export type Cookie = { name: string; value: string };
export type CookieToSet = Cookie & { options: CookieOptions };

// Sessions from before December 2026 carry Supabase's own name. They are still accepted, so nobody
// was logged out, and get the new one the first time they are renewed (within the hour).
const OLD = /^sb-[a-z0-9]+-auth-token(\.\d+)?$/i;

export function sessionCookies(all: Cookie[]): Cookie[] {
  if (all.some((c) => isSession(c.name))) return all;
  return all.map((c) => { const old = c.name.match(OLD); return old ? { name: SESSION_NAME + (old[1] ?? ""), value: c.value } : c; });
}

/** Logged in before the change, and not renewed since. */
export const isOldSession = (all: Cookie[]) => all.some((c) => OLD.test(c.name)) && !all.some((c) => isSession(c.name));

const isSession = (name: string) => name === SESSION_NAME || name.startsWith(`${SESSION_NAME}.`);

/** What to send when Supabase changes the session: its own cookies, the sign, and the end of any old copy. */
export function outgoing(toSet: CookieToSet[], has: Cookie[]): CookieToSet[] {
  const session = toSet.filter((c) => isSession(c.name));
  if (!session.length) return toSet;
  const signedIn = session.some((c) => c.value);
  const sign: CookieToSet = {
    name: SIGNED_IN_NAME, value: signedIn ? Date.now().toString(36) : "",
    options: { secure: LIVE, sameSite: "lax", path: "/", httpOnly: false, maxAge: signedIn ? IDLE_SEC : 0 },
  };
  return [...toSet, sign, ...has.filter((c) => OLD.test(c.name)).map((c) => gone(c.name))];
}

/** Every cookie to remove so that nothing of the session is left in this browser. */
export function endOfSession(has: Cookie[]): CookieToSet[] {
  return has.filter((c) => isSession(c.name) || c.name === SIGNED_IN_NAME || OLD.test(c.name)).map((c) => gone(c.name));
}

const gone = (name: string): CookieToSet => ({ name, value: "", options: { path: "/", secure: LIVE, maxAge: 0 } });
