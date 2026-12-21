import { NextResponse, type NextRequest } from "next/server";
import { compareHref, parseCompareSlug } from "@/lib/compare";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
