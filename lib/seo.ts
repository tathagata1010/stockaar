import type { Metadata } from "next";
import { APP_NAME, APP_TAGLINE } from "./constants";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://stockaar.vercel.app").replace(/\/+$/, "");
}

/** Facts for search engines, safe inside a page: a "<" in the data cannot end the script early. */
export const jsonLdText = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");

/** Next writes sitemap URLs into XML verbatim, so symbols such as M&M must be encoded. */
export function sitemapUrl(path: string): string {
  return siteUrl() + path.split("/").map(encodeURIComponent).join("/");
}

/** The picture of a page (app/card/route.ts). */
export const cardUrl = (path: string, shape: "wide" | "square" | "tall" | "words" = "wide") => `/card?of=${encodeURIComponent(path)}${shape === "wide" ? "" : `&shape=${shape}`}`;

/**
 * A page's title and description, with what a chat or a social site shows when somebody sends its
 * link: the page's own words and its own picture. Without this every link looks the same, since a
 * page that says nothing takes the words of app/layout.tsx. `of` is for a page whose picture
 * depends on more than its main address, such as a sum somebody has filled in.
 */
export function preview<T extends Metadata>(page: T, of?: string): T & Metadata {
  const t = page.title, canonical = page.alternates?.canonical, path = typeof canonical === "string" ? canonical : "/";
  const title = (typeof t === "string" ? t : t && "absolute" in t ? t.absolute : null) || `${APP_NAME}: ${APP_TAGLINE}`, description = page.description ?? undefined;
  // The day is there for sites that keep a picture by its address: tomorrow's is a new one.
  const images = [{ url: `${cardUrl(of ?? path)}&d=${new Date().toISOString().slice(0, 10)}`, width: 1200, height: 630, alt: title }];
  // Search engines cut a title at about sixty letters, and show the site's name on a line of its own.
  const shown = typeof t === "string" && t.length > 60 ? { absolute: t } : t;
  return { ...page, ...(shown ? { title: shown } : {}), openGraph: { type: "website", siteName: APP_NAME, locale: "en_IN", url: of ?? path, title, description, images, ...page.openGraph }, twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) } };
}
