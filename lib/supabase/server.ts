import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { limited } from "./limited";
import { SESSION_COOKIE, outgoing, sessionCookies, type CookieToSet } from "./cookies";

/** Supabase as the person asking: the database's own rules decide what they can reach. One per request, never shared. */
export async function createClient() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: SESSION_COOKIE,
    global: limited,
    cookies: {
      getAll: () => sessionCookies(jar.getAll()),
      setAll: (toSet: CookieToSet[]) => {
        try {
          for (const c of outgoing(toSet, jar.getAll())) jar.set(c.name, c.value, c.options);
        } catch {
          // A page cannot set cookies. The proxy has already renewed the session by then.
        }
      },
    },
  });
}
