import { NextResponse, type NextRequest } from "next/server";
import { fromThisSite } from "@/lib/auth/same-site";
import { compareHref, parseCompareSlug } from "@/lib/compare";
import { guardPage } from "@/lib/supabase/middleware";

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
  // Only the host changes. Building the address from the path would let "//elsewhere.com" replace it.
  const url = request.nextUrl.clone();
  url.protocol = target.protocol;
  url.host = target.host;
  url.port = target.port;
  return NextResponse.redirect(url, 308);
}

/** Called by other servers, which prove themselves with a secret or need no account. Never by a reader's browser. */
const FOR_SERVERS = ["/api/mcp", "/api/razorpay/webhook", "/api/cron/", "/api/admin/"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) {
    if (fromThisSite(request) || FOR_SERVERS.some((p) => pathname.startsWith(p))) return NextResponse.next();
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const moved = toOwnDomain(request);
  if (moved) return moved;
  // Done here, not in the page: pages stream, so a redirect there would go out with a 200 status.
  const raw = pathname.match(/^\/compare\/([^/]+)$/)?.[1];
  const pair = raw ? parseCompareSlug(raw) : null;
  if (raw && pair) {
    const href = compareHref(...pair);
    if (decodeURIComponent(raw) !== decodeURIComponent(href.slice("/compare/".length))) {
      return NextResponse.redirect(new URL(href, request.url), 308);
    }
  }
  return guardPage(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|voice/|favicon.ico|sw.js|offline.html|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
