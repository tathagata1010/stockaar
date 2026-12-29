import type { MetadataRoute } from "next";

/** Shows that the notice comes from this site (indexnow.org): the same word is served at /<key>.txt. It is meant to be public. */
export const TELL_KEY = "5a3aad3730fd057d62188e2949d74dfe";

/** On Saturday every page, once the week's figures are in. On other days only the pages that say something new each day. */
export const worthTelling = (pages: MetadataRoute.Sitemap, now: Date): string[] =>
  pages.filter((p) => now.getUTCDay() === 6 || (p.changeFrequency === "daily" && (p.priority ?? 0) >= 0.8)).map((p) => p.url).slice(0, 10_000);
