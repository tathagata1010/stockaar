// What we might build next, and what was built because somebody asked. The list is written here by
// hand; the votes are in the database. Nothing goes under DONE unless a real person asked for it.
export type Idea = { id: string; title: string; text: string; /** Being worked on now. */ building?: boolean };

export const IDEAS: Idea[] = [
  { id: "hindi", title: "The whole site in Hindi", text: "Search already understands Hindi. This would be every page." },
  { id: "whatsapp-alerts", title: "Alerts on WhatsApp", text: "A message when your price is reached, in place of an email." },
  { id: "all-companies", title: "Every company on NSE", text: "Today it covers the largest 750." },
  { id: "live-prices", title: "Prices without the delay", text: "They are about 15 minutes late today." },
  { id: "listen", title: "Listen to a company", text: "Its story read aloud, for the bus or a walk." },
  { id: "family", title: "One view for a family", text: "Several people's holdings added up, still on your own device." },
];
export const isIdea = (id: unknown): id is string => typeof id === "string" && IDEAS.some((i) => i.id === id);

export const DONE: { asked: string; did: string; when: string }[] = [
  { asked: "The search box grows when I open the app on my iPhone.", did: "It now stays the size it was.", when: "December 2026" },
];

export type Counts = Record<string, number>;
/** The sort of page, for counting. Never which company or fund it was about. */
export const sortOf = (path: string) => (/^[a-z0-9-]{1,30}$/.test(path.split("/")[1] ?? "") ? path.split("/")[1] : "home");
/** Most wanted first; what nobody has voted on keeps its place in the list. */
export const ranked = (ideas: Idea[], votes: Counts): Idea[] => ideas.map((i, at) => ({ i, at })).sort((a, b) => (votes[b.i.id] ?? 0) - (votes[a.i.id] ?? 0) || a.at - b.at).map((x) => x.i);

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
export type Told = { words: string; page: string; email: string | null };
/** What someone sent, tidied, or the reason it cannot be taken. */
export function readTold(body: unknown): Told | { error: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>, text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const words = text(b.words).replace(/\u0000/g, ""), email = text(b.email).toLowerCase(), page = text(b.page).split(/[?#]/)[0];
  if (words.length < 3) return { error: "Write a few words first." };
  if (words.length > 2000) return { error: "That is a little long. Keep it under 2,000 letters." };
  if (email && (email.length > 254 || !EMAIL.test(email))) return { error: "That email address does not look right." };
  return { words, email: email || null, page: /^\/[^\s\\]*$/.test(page) && page.length <= 200 ? page : "/" };
}
