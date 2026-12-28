export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://stockaar.vercel.app").replace(/\/+$/, "");
}

/** Facts for search engines, safe inside a page: a "<" in the data cannot end the script early. */
export const jsonLdText = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");

/** Next writes sitemap URLs into XML verbatim, so symbols such as M&M must be encoded. */
export function sitemapUrl(path: string): string {
  return siteUrl() + path.split("/").map(encodeURIComponent).join("/");
}
