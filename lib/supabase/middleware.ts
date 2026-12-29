import { createServerClient } from "@supabase/ssr";
import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { devLogin } from "@/lib/auth/dev";
import { whoIs } from "@/lib/auth/who";
import { contentPolicy } from "@/lib/csp";
import { motionScript } from "@/lib/motion-script";
import { themeScript } from "@/lib/theme-script";
import { SESSION_COOKIE, outgoing, sessionCookies, type CookieToSet } from "./cookies";
import { limited } from "./limited";

// Personal pages: signed-out visitors go to the login. Everything else is public and the same for
// everyone, so it does no session work at all. /read is personal because it shows other
// publishers' articles. next.config.js leaves these paths out of the public content policy.
export const PERSONAL = ["/watchlist", "/alerts", "/account", "/read", "/research"];
const LOGIN = ["/auth"];
/** Somebody without an account has a watchlist too, kept in their own browser. That page is public and knows nothing about them. */
const WITHOUT_ACCOUNT: Record<string, string> = { "/watchlist": "/saved" };

const matches = (path: string, prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/** The two small scripts in app/layout.tsx that run before the page is drawn. */
const hashes = [themeScript, motionScript].map((s) => `sha256-${createHash("sha256").update(s).digest("base64")}`);

/** Renews the session, turns away whoever is not logged in, and gives the page its own content policy. */
export async function guardPage(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const personal = matches(pathname, PERSONAL);
  if (!personal && !matches(pathname, LOGIN)) return NextResponse.next();

  const policy = contentPolicy({ nonce: randomBytes(16).toString("base64"), hashes });
  const cookiesOut: CookieToSet[] = [];
  const finish = (response: NextResponse) => {
    for (const c of cookiesOut) response.cookies.set(c.name, c.value, c.options);
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  };
  const goOn = () => {
    const headers = new Headers(request.headers);
    // Next.js reads the one-time code from here and puts it on its own scripts.
    headers.set("Content-Security-Policy", policy);
    return finish(NextResponse.next({ request: { headers } }));
  };
  const sendTo = (path: string, next = `?next=${encodeURIComponent(pathname + search)}`) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = next;
    return finish(NextResponse.redirect(url));
  };

  // Forms and the way back from Google set the session themselves; two hands on the same cookie could
  // leave the older one. They check who is asking on their own.
  if (!["GET", "HEAD"].includes(request.method) || pathname === "/auth/callback") return goOn();

  const has = sessionCookies(request.cookies.getAll()).some((c) => c.name.startsWith(SESSION_COOKIE.name));
  if (!has) return !personal || devLogin ? goOn() : WITHOUT_ACCOUNT[pathname] ? sendTo(WITHOUT_ACCOUNT[pathname], "") : sendTo("/auth/login");

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: SESSION_COOKIE,
    global: limited,
    cookies: {
      getAll: () => sessionCookies(request.cookies.getAll()),
      setAll: (toSet: CookieToSet[]) => {
        const all = outgoing(toSet, request.cookies.getAll());
        // For the page about to be made, and for the browser.
        for (const c of all) if (c.value) request.cookies.set(c.name, c.value); else request.cookies.delete(c.name);
        cookiesOut.push(...all);
      },
    },
  });
  const who = await whoIs(supabase);
  if (!personal || who.state === "in") return goOn();
  if (who.state === "code") return sendTo("/auth/two-step");
  return devLogin ? goOn() : sendTo("/auth/login");
}
