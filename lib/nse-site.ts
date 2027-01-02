/** NSE's website, named here and nowhere else. It used to be www.nseindia.com, which now only forwards (seen 31 December 2026). Its file hosts (nsearchives, archives) still answer at the old name. */
export const NSE_SITE = "https://www.nseindia.in";
/** Part of the name a saved cookie is kept under, so one given at an earlier address is never sent to a new one. */
export const NSE_HOST = new URL(NSE_SITE).host;
const DOMAIN = NSE_HOST.replace(/^www/, "");

/** The website's cookie for an address on its own domain and none for any other, as a browser would do. */
export function cookieFor(url: string, cookie: string | null): Record<string, string> {
  return cookie && new URL(url).hostname.endsWith(DOMAIN) ? { Cookie: cookie } : {};
}
