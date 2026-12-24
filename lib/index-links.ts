/** Indices that had a page under another address before the full list existed. */
const OLD: Record<string, string> = { "nifty-bank": "bank-nifty" };
const BACK = Object.fromEntries(Object.entries(OLD).map(([a, b]) => [b, a]));
export const indexHref = (slug: string) => `/indices/${OLD[slug] ?? slug}`;
/** The slug used in NSE's daily file for a page address. */
export const fileSlug = (page: string) => BACK[page] ?? page;
/** The page an address should move to, when it has an older one. */
export const movedTo = (page: string) => (OLD[page] ? `/indices/${OLD[page]}` : null);
