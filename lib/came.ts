// Where people come from, and how a page travels onward. Only the name of the place is kept, on
// the visitor's own device, and only counts leave it: which channel brought a visit, and which
// brought somebody who joined. That is how we learn which channel is worth more work.

/** Every tag we put on a link of our own, and the places people arrive from without one. Nothing else is counted by name. */
export const PLACES = ["whatsapp", "telegram", "x", "bluesky", "mastodon", "linkedin", "instagram", "youtube", "discord", "reddit", "facebook", "threads", "quora", "producthunt", "google", "bing", "duckduckgo", "chatgpt", "claude", "perplexity", "gemini", "email", "newsletter", "link", "picture", "card", "other", "direct"] as const;
export type Place = (typeof PLACES)[number];

const HOSTS: [RegExp, Place][] = [
  [/(^|\.)gemini\.google\.com$/, "gemini"], [/(^|\.)mail\.google\.com$/, "email"], [/(^|\.)google\.[a-z.]+$/, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x"], [/(^|\.)(whatsapp\.com|wa\.me|com\.whatsapp(\.w4b)?)$/, "whatsapp"], [/(^|\.)(t\.me|telegram\.(org|me)|org\.telegram\.messenger)$/, "telegram"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)(facebook\.com|fb\.com)$/, "facebook"], [/(^|\.)threads\.(net|com)$/, "threads"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)reddit\.com$/, "reddit"], [/(^|\.)quora\.com$/, "quora"], [/(^|\.)bsky\.app$/, "bluesky"], [/(^|\.)producthunt\.com$/, "producthunt"], [/(^|\.)discord(app)?\.com$/, "discord"],
  [/(^|\.)(chatgpt|openai)\.com$/, "chatgpt"], [/(^|\.)claude\.ai$/, "claude"], [/(^|\.)perplexity\.ai$/, "perplexity"],
];

/** The place behind an address and the page it was opened from. Null while someone is only moving about on our own site. */
export function placeOf(href: string, referrer: string): Place | null {
  const url = new URL(href), tag = (url.searchParams.get("via") ?? url.searchParams.get("utm_source") ?? "").toLowerCase();
  if (tag) return (PLACES as readonly string[]).includes(tag) ? (tag as Place) : "other";
  if (!referrer) return "direct";
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return "other"; }
  if (host === url.hostname) return null;
  return HOSTS.find(([is]) => is.test(host))?.[1] ?? "other";
}

/** An address without the marks of how it was last sent, so that sending it on starts afresh. */
export function plainPath(href: string): string {
  const u = new URL(href, "https://site.test");
  for (const k of [...u.searchParams.keys()]) if (k === "via" || k.startsWith("utm_") || /^(fbclid|gclid|igshid)$/.test(k)) u.searchParams.delete(k);
  return u.pathname + u.search;
}
export function sentLink(origin: string, path: string, via: Place): string {
  const u = new URL(path, origin);
  u.searchParams.set("via", via);
  return u.toString();
}

/** Where each app takes a message. The words come first, then the link on a line of its own. */
export const APPS = {
  whatsapp: (say: string, link: string) => `https://wa.me/?text=${encodeURIComponent(`${say}\n${link}`)}`,
  telegram: (say: string, link: string) => `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(say)}`,
  x: (say: string, link: string) => `https://x.com/intent/post?text=${encodeURIComponent(say)}&url=${encodeURIComponent(link)}`,
} as const;

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** A picture for somebody's own site or blog. It is drawn again every day, needs no script, and brings readers here. */
export const cardCode = (origin: string, path: string, alt: string) => `<a href="${safe(sentLink(origin, path, "card"))}"><img src="${safe(`${origin}/card?of=${encodeURIComponent(path)}`)}" alt="${safe(alt)}" width="600" height="315" loading="lazy" style="max-width:100%;height:auto"></a>`;
