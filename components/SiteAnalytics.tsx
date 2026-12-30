"use client";

import { Analytics } from "@vercel/analytics/next";

/** Counts page views. Login links carry a one-time code, the reader what someone is reading and a wish its sender's name, so those go without the part after the "?" or the "#". */
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => {
    const url = new URL(event.url);
    return /^\/(auth|read|account|wish)(\/|$)/.test(url.pathname) ? { ...event, url: url.origin + url.pathname } : event;
  }} />;
}
