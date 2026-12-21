/** Marks sites whose only icon is 16 pixels wide. */
export const SMALL = "16:";

/**
 * Where a company's icon is fetched from. Entries in logo-domains.json are either a
 * website, read through Google's icon service, or the full address of a larger icon
 * on the company's own site.
 */
export function iconUrl(source: string): string {
  if (source.startsWith("https://")) return source;
  const domain = source.startsWith(SMALL) ? source.slice(SMALL.length) : source;
  return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(`https://${domain}`)}&size=128`;
}
