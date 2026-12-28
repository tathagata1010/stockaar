// Kept apart from lib/compare.ts, which carries the list of every company, so that a page
// can link to a comparison without loading it.
export const SEP = "-vs-";

/** Alphabetical order gives each set of companies exactly one URL. */
export function compareSlug(...symbols: string[]): string {
  return [...symbols].sort().join(SEP);
}
export const compareHref = (...symbols: string[]) => `/compare/${encodeURIComponent(compareSlug(...symbols))}`;
