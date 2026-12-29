// What a page may load and where it may send things (Content-Security-Policy). Plain JavaScript
// because next.config.js needs it for the public pages and proxy.ts for the personal ones.
const DEV = process.env.NODE_ENV === "development";
const origin = (url) => { try { return new URL(url).origin; } catch { return ""; } };

/**
 * Public pages are one copy for everyone, so they cannot carry a one-time code and their own
 * inline scripts are let through. Personal and login pages are made for each visit: there only
 * scripts with that visit's code run, and an injected one does nothing.
 * @param {{ nonce?: string, hashes?: string[] }} [visit]
 */
function contentPolicy({ nonce, hashes = [] } = {}) {
  const scripts = nonce
    ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...hashes.map((h) => `'${h}'`)]
    : ["'self'", "'unsafe-inline'", "https://checkout.razorpay.com"];
  return [
    ["default-src", "'self'"],
    ["script-src", ...scripts, ...(DEV ? ["'unsafe-eval'"] : [])],
    ["style-src", "'self'", "'unsafe-inline'"],
    // News pictures come from any publisher.
    ["img-src", "'self'", "data:", "blob:", "https:"],
    ["font-src", "'self'", "data:"],
    ["media-src", "'self'", "blob:"],
    // The browser never talks to Supabase: only our server does.
    ["connect-src", "'self'", "https://*.razorpay.com", ...(DEV ? ["ws:"] : [])],
    ["frame-src", "https://api.razorpay.com", "https://checkout.razorpay.com"],
    ["worker-src", "'self'"],
    ["manifest-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'none'"],
    // The Google button is a form that ends at Google, by way of Supabase.
    ["form-action", "'self'", origin(process.env.NEXT_PUBLIC_SUPABASE_URL), "https://accounts.google.com"],
    ["frame-ancestors", "'none'"],
  ].map((rule) => rule.filter(Boolean).join(" ")).join("; ");
}

module.exports = { contentPolicy };
