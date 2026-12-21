export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://stockaar.vercel.app").replace(/\/+$/, "");
}

/** Next writes sitemap URLs into XML verbatim, so symbols such as M&M must be encoded. */
export function sitemapUrl(path: string): string {
  return siteUrl() + path.split("/").map(encodeURIComponent).join("/");
}
