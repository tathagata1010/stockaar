import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { Carry } from "@/components/anim/Carry";
import { PhoneApp } from "@/components/PhoneApp";
import { Came } from "@/components/share/Came";
import { StockPeek } from "@/components/StockPeek";
import { motionScript } from "@/lib/motion-script";
import { cardUrl, siteUrl } from "@/lib/seo";

// Plex has tabular figures by default and a matching Devanagari cut for Hindi. The files
// are kept here because a build that asks Google for them fails whenever Google changes its addresses.
const sans = localFont({ src: "./fonts/plex-sans.woff2", weight: "400 700", variable: "--font-sans", display: "swap" });
/** Rarer letters and signs, ₹ among them. */
const ext = localFont({
  src: "./fonts/plex-sans-ext.woff2", weight: "400 700", variable: "--font-ext", display: "swap", adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
const deva = localFont({
  src: [{ path: "./fonts/plex-devanagari-400.woff2", weight: "400" }, { path: "./fonts/plex-devanagari-600.woff2", weight: "600" }],
  variable: "--font-deva", display: "swap", adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0900-097F, U+1CD0-1CF4, U+1CF7-1CF9, U+200C-200D, U+25CC, U+A830-A839, U+A8E0-A8FF, U+11B00-11B0A" }],
});

const SITE_URL = siteUrl();
const DESCRIPTION =
  "Free research on 750 NSE stocks: scans with every rule shown and what happened next, a screener you can type to in English or Hindi, a market map and quarterly results.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${APP_NAME}: Free NSE Stock Scans, Screener and Market Map`,
    template: `%s | ${APP_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: APP_NAME,
  keywords: [
    "Indian stock market",
    "NSE",
    "BSE",
    "Nifty 50",
    "Sensex",
    "Bank Nifty",
    "stock screener India",
    "live share price",
    "stock analysis India",
    "hot stocks NSE",
    "market anomalies",
  ],
  authors: [{ name: APP_NAME }],
  creator: APP_NAME,
  publisher: APP_NAME,
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: SITE_URL,
    siteName: APP_NAME,
    title: `${APP_NAME}: ${APP_TAGLINE}`,
    description: DESCRIPTION,
    images: [{ url: cardUrl("/"), width: 1200, height: 630, alt: `${APP_NAME}: ${APP_TAGLINE}` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME}: ${APP_TAGLINE}`,
    description: DESCRIPTION,
    images: [cardUrl("/")],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  category: "finance",
  // The name under the icon on an iPhone, and a page that starts below the clock.
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};
/** "cover" is what makes an iPhone tell the page how much room its own bars need. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

const noFlashScript = `
(function() {
  try {
    var t = localStorage.getItem('theme');
    if (t !== 'dark') t = 'light';
    document.documentElement.setAttribute('data-theme', t);
    var m = document.createElement('meta');
    m.name = 'theme-color';
    m.content = t === 'dark' ? '#101216' : '#f9f8f5';
    document.head.appendChild(m);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
  try {
    var u = JSON.parse(localStorage.getItem('stockaar:time:v1') || '{}');
    for (var k in u) if (u[k].s * Math.pow(0.5, (Date.now() - u[k].at) / 12096e5) >= 60) document.documentElement.setAttribute('data-known', '');
  } catch (e) {}
  try {
    var n = navigator;
    if (n.standalone === true || matchMedia('(display-mode: standalone)').matches) document.documentElement.setAttribute('data-app', /iphone|ipad|ipod/i.test(n.userAgent) || (/macintosh/i.test(n.userAgent) && n.maxTouchPoints > 1) ? 'ios' : 'other');
    addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__install = e; });
  } catch (e) {}
})();
`.trim();

const organizationJsonLdStr = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: APP_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  description: DESCRIPTION,
  alternateName: "Bazaar Dots",
});

const websiteJsonLdStr = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: APP_NAME,
  alternateName: "Bazaar Dots",
  url: SITE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/stock/{search_term_string}`,
    "query-input": "required name=search_term_string",
  },
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${sans.variable} ${ext.variable} ${deva.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashScript }} />
        <script dangerouslySetInnerHTML={{ __html: motionScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: organizationJsonLdStr }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: websiteJsonLdStr }}
        />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Carry />
        <StockPeek />
        <PhoneApp />
        <Came />
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
