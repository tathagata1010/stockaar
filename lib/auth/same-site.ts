const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Whether a change was asked for by a page of this site, not by another site using the
 * reader's login (CSRF). Browsers say where a request came from in Sec-Fetch-Site; older ones
 * only send Origin. A change that says neither is refused: every browser we support sends one.
 */
export function fromThisSite(request: { method: string; headers: Pick<Headers, "get"> }): boolean {
  if (SAFE.has(request.method.toUpperCase())) return true;
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin"), host = request.headers.get("host");
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}
