import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Sans_Devanagari } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { APP_TAGLINE, BRAND_ASCII as APP_NAME, APP_NAME as BRAND_STYLED } from "@/lib/constants";
import { siteUrl } from "@/lib/seo";

// Plex has tabular figures by default and a matching Devanagari cut for the wordmark.
const sans = IBM_Plex_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], variable: "--font-sans", display: "swap" });
const deva = IBM_Plex_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "600"], variable: "--font-deva", display: "swap" });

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
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME}: ${APP_TAGLINE}`,
    description: DESCRIPTION,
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
};

const noFlashScript = `
(function() {
  try {
    var t = localStorage.getItem('theme');
    if (t !== 'dark') t = 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
`.trim();

const organizationJsonLdStr = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: APP_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
  description: DESCRIPTION,
  alternateName: BRAND_STYLED,
});

const websiteJsonLdStr = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: APP_NAME,
  alternateName: BRAND_STYLED,
  url: SITE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/stock/{search_term_string}`,
    "query-input": "required name=search_term_string",
  },
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${sans.variable} ${deva.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashScript }} />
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
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
