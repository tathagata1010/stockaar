"use client";

import { Analytics } from "@vercel/analytics/next";

/** Counts page views. Login links carry a one-time code and the reader carries what someone is reading, so those go without the part after the "?". */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => {
    const url = new URL(event.url);
    return /^\/(auth|read|account)(\/|$)/.test(url.pathname) ? { ...event, url: url.origin + url.pathname } : event;
  }} />;
}
