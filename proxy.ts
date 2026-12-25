import { NextResponse, type NextRequest } from "next/server";
import { compareHref, parseCompareSlug } from "@/lib/compare";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Once the site has its own domain (NEXT_PUBLIC_SITE_URL), visits to the vercel.app
 * address move there, so search engines see one site instead of two copies. Only
 * production pages: preview builds keep their own address, and APIs are left alone so
 * webhooks and scheduled jobs still pointing at the old address keep working.
 */
function toOwnDomain(request: NextRequest): NextResponse | null {
  const own = process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_ENV !== "production" || !own) return null;
  const host = request.headers.get("host") ?? "";
  const target = new URL(own);
  if (!host.endsWith(".vercel.app") || target.host === host || request.nextUrl.pathname.startsWith("/api/")) return null;
  return NextResponse.redirect(new URL(request.nextUrl.pathname + request.nextUrl.search, target), 308);
}

export async function proxy(request: NextRequest) {
  const moved = toOwnDomain(request);
  if (moved) return moved;
  // Done here, not in the page: pages stream, so a redirect there would go out with a 200 status.
  const raw = request.nextUrl.pathname.match(/^\/compare\/([^/]+)$/)?.[1];
  const pair = raw ? parseCompareSlug(raw) : null;
  if (raw && pair) {
    const href = compareHref(...pair);
    if (decodeURIComponent(raw) !== decodeURIComponent(href.slice("/compare/".length))) {
      return NextResponse.redirect(new URL(href, request.url), 308);
    }
  }
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|offline.html|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
