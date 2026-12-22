// Every link in a post says where the visitor came from, so Vercel Analytics and
// Search Console can show which channel brings people back.
import { siteUrl } from "@/lib/seo";
import type { Channel } from "./types";

export function utmLink(path: string, channel: Channel, campaign: string, content?: string): string {
  const url = new URL(path, `${siteUrl()}/`);
  url.searchParams.set("utm_source", channel);
  url.searchParams.set("utm_medium", channel === "whatsapp" || channel === "telegram" || channel === "discord" ? "messaging" : "social");
  url.searchParams.set("utm_campaign", campaign);
  if (content) url.searchParams.set("utm_content", content);
  return url.toString();
}

/** The link as people read it: no scheme, no tracking. "stockaar.vercel.app/scans/fresh-52-week-highs". */
export function displayLink(link: string): string {
  const u = new URL(link);
  for (const k of [...u.searchParams.keys()]) if (k.startsWith("utm_")) u.searchParams.delete(k);
  const rest = `${u.pathname === "/" ? "" : u.pathname}${u.search}`;
  return `${u.host}${rest}`;
}

/** "wrap_20261221". */
export const campaignFor = (kind: string, date: string) => `${kind.replace(/-/g, "_")}_${date.replace(/-/g, "")}`;
