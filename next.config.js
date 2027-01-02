const { contentPolicy } = require("./lib/csp");

/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), interest-cohort=()" },
];

// Every page except the personal ones, sign-in, admin, the reader and Next's own files.
const PUBLIC_PAGES = "/:path((?!api/|account|watchlist|alerts|auth|admin|read|research|_next/|onboarding).*)";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // pdfjs-dist ships .mjs files that webpack's RSC bundler mishandles
  // (throws "Object.defineProperty called on non-object"). Load it at runtime
  // from node_modules instead so Node's native ESM loader handles it.
  serverExternalPackages: ["pdf-parse", "pdfjs-dist", "jsdom", "@mozilla/readability", "dompurify"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Personal and login pages get a stricter policy, made fresh for each visit in lib/supabase/middleware.ts.
      { source: "/:path((?!(?:account|watchlist|alerts|auth|read|research)(?:/|$)).*)", headers: [{ key: "Content-Security-Policy", value: contentPolicy() }] },
      // Siddhant's sentences. A clip is named after its words, so it never changes.
      { source: "/voice/:clip(.*\\.mp3)", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Links from our emails carry a one-time code: never tell another site the address of these pages.
      { source: "/auth/:path*", headers: [{ key: "Referrer-Policy", value: "same-origin" }] },
      { source: "/api/:path(me|watchlist|alerts|account|push)/:rest*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
      // Public pages are the same for everyone (the session is read in the browser), so
      // Vercel's CDN keeps each one for five minutes and keeps serving it for up to an
      // hour while it fetches a fresh copy. Most visits then run no code at all. The
      // Vercel- header reaches only Vercel's CDN; browsers keep Next's own no-store.
      // Personal pages, sign-in, admin and every API are left out.
      { source: PUBLIC_PAGES, headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=300, stale-while-revalidate=3600" }] },
      // Public data the pages fetch from the browser.
      { source: "/api/stocks/quote", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=30, stale-while-revalidate=120" }] },
      { source: "/api/stocks/search", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=86400" }] },
      { source: "/api/stocks/:symbol/history", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=600, stale-while-revalidate=3600" }] },
      { source: "/api/stocks/:symbol/corporate-actions", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=21600, stale-while-revalidate=86400" }] },
      { source: "/api/today", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=1800, stale-while-revalidate=21600" }] },
      { source: "/api/funds/:path*", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=3600, stale-while-revalidate=86400" }] },
      { source: "/api/indices/:slug*", headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=60, stale-while-revalidate=300" }] },
    ];
  },
  async redirects() {
    return [
      { source: "/calls", destination: "/hot-stocks", permanent: true },
      { source: "/tools/should-i-buy", destination: "/tools/stock-check", permanent: true },
    ];
  },
};
module.exports = nextConfig;
