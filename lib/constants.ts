/**
 * The name, as it is written in a sentence. Import it: nothing else should spell it out.
 * What people's browsers have saved still starts with "stockaar:", the first name. Leave those
 * keys alone, or everyone loses their watch history, scans and settings.
 */
export const APP_NAME = "Bazaardots" as const;
/** Public contact inbox. Override once a domain mailbox exists. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "stockaarin@gmail.com";
/** A place to follow the site from, such as a WhatsApp channel. Shown on the ideas page once it exists. */
export const COMMUNITY_URL = /^https:\/\//.test(process.env.NEXT_PUBLIC_COMMUNITY_URL ?? "") ? process.env.NEXT_PUBLIC_COMMUNITY_URL! : "";
/** Our own public pages elsewhere, each open without a login. They are in the footer and in the facts for search engines (app/layout.tsx).
 * YouTube, Bluesky and Facebook are linked by their lasting numbers, so a new handle there does not break the link. */
export const PROFILES: { name: string; href: string }[] = [
  { name: "YouTube", href: "https://www.youtube.com/channel/UCBhUL7iAVf2RM-J64d2shCw" },
  { name: "Instagram", href: "https://www.instagram.com/stockaarin/" },
  { name: "Facebook", href: "https://www.facebook.com/people/Bazaardots/61598382715518/" },
  { name: "X", href: "https://x.com/stockaarin" },
  { name: "Bluesky", href: "https://bsky.app/profile/did:plc:45b6oxb7j2ddezdvkmy2uap5" },
  { name: "Mastodon", href: "https://mastodon.social/@stockaar" },
];
/** Grievance officer's name, shown on the privacy and contact pages when set. */
export const GRIEVANCE_OFFICER = process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER || "";
export const APP_TAGLINE = "Stock research that shows its working" as const;

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceMonthly: 0,
    // Temporarily lifted to 15 for all users while Pro tier launch is pending.
    maxWatchlistItems: 15,
    maxAlerts: 15,
    features: [
      "Track up to 15 stocks",
      "15 active price alerts",
      "Market dashboard",
      "Email alerts",
    ],
  },
  pro_monthly: {
    id: "pro_monthly",
    name: "Pro",
    priceMonthly: 299,
    razorpayPlanEnv: "RAZORPAY_PLAN_MONTHLY",
    maxWatchlistItems: Infinity,
    maxAlerts: Infinity,
    features: [
      "Unlimited stocks",
      "Unlimited alerts",
      "Priority email delivery",
      "Advanced market data",
    ],
  },
  pro_annual: {
    id: "pro_annual",
    name: "Pro (Annual)",
    priceMonthly: 250,
    priceAnnual: 2999,
    razorpayPlanEnv: "RAZORPAY_PLAN_ANNUAL",
    maxWatchlistItems: Infinity,
    maxAlerts: Infinity,
    features: [
      "Everything in Pro",
      "2 months free (₹2,999/yr)",
      "Locked-in pricing",
    ],
  },
} as const;

export type PlanId = keyof typeof PLANS;

// Indian market hours (IST)
export const MARKET_OPEN_MIN = 9 * 60 + 15; // 555
export const MARKET_CLOSE_MIN = 15 * 60 + 30; // 930

/**
 * Weekdays on which NSE and BSE do not trade. 2026: every weekday with no NSE file, and Christmas.
 * 2027: BSE notice 20261222-8. The next list is published each December; add it here then.
 */
const HOLIDAYS = new Set([
  "2026-01-15", "2026-01-26", "2026-03-03", "2026-03-26", "2026-03-31", "2026-04-03", "2026-04-14", "2026-05-01", "2026-05-28", "2026-06-26", "2026-09-14", "2026-10-02", "2026-10-20", "2026-11-10", "2026-11-24", "2026-12-25",
  "2027-01-26", "2027-03-10", "2027-03-22", "2027-03-26", "2027-04-14", "2027-04-15", "2027-04-19", "2027-05-17", "2027-06-16", "2027-10-29",
]);

/** Whether the exchanges' list of holidays for that year has been entered above. */
export const holidaysKnown = (year: number): boolean => [...HOLIDAYS].some((d) => d.startsWith(`${year}-`));

/** Whether the exchanges trade on the Indian day that `at` falls on. */
export function isTradingDay(at: number): boolean {
  const ist = new Date(at + 5.5 * 3_600_000), day = ist.getUTCDay();
  return day !== 0 && day !== 6 && !HOLIDAYS.has(ist.toISOString().slice(0, 10));
}

/** Where the trading day stands: minutes until it closes, or until it next opens and what to call that moment. */
export function marketDay(now: number): { open: true; at: number; minutes: number } | { open: false; opens: string; minutes: number } {
  const start = startOfIstDay(now), minute = Math.floor((now - start) / 60_000);
  if (isTradingDay(now) && minute >= MARKET_OPEN_MIN && minute < MARKET_CLOSE_MIN) {
    return { open: true, at: (minute - MARKET_OPEN_MIN) / (MARKET_CLOSE_MIN - MARKET_OPEN_MIN), minutes: MARKET_CLOSE_MIN - minute };
  }
  let day = 0;
  while (!isTradingDay(start + day * 86_400_000) || (day === 0 && minute >= MARKET_OPEN_MIN)) day++;
  const opens = start + day * 86_400_000 + MARKET_OPEN_MIN * 60_000;
  const name = day === 0 ? "today" : day === 1 ? "tomorrow" : `on ${new Date(opens).toLocaleDateString("en-IN", { weekday: "long", timeZone: "Asia/Kolkata" })}`;
  return { open: false, opens: `${name} at 9:15`, minutes: Math.ceil((opens - now) / 60_000) };
}

export function isMarketOpen(now: Date = new Date()): boolean {
  if (!isTradingDay(now.getTime())) return false;
  // Convert to IST (UTC+5:30)
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return minutes >= MARKET_OPEN_MIN && minutes <= MARKET_CLOSE_MIN;
}

export const INDICES = [
  { symbol: "NIFTY 50", key: "NSE_INDEX|Nifty 50" },
  { symbol: "SENSEX", key: "BSE_INDEX|SENSEX" },
  { symbol: "BANK NIFTY", key: "NSE_INDEX|Nifty Bank" },
] as const;

/**
 * Whether prices read at `at` are still the latest there are: nothing has traded since, so
 * reading them again would only repeat them. Covers evenings, nights, weekends and holidays.
 */
export function sinceLastClose(at: number, now = Date.now()): boolean {
  if (at > now) return true;
  // Quotes run up to 15 minutes behind the close.
  const settled = (MARKET_CLOSE_MIN + 20) * 60_000;
  let close = startOfIstDay(now) + settled;
  while (close > now || !isTradingDay(close)) close -= 86_400_000;
  const opened = startOfIstDay(now) + MARKET_OPEN_MIN * 60_000;
  return at >= close && (now < opened || !isTradingDay(now) || close > opened);
}

/** Midnight in India, as a timestamp, for the day that `now` falls on. */
export function startOfIstDay(now: number): number {
  const offset = 5.5 * 3_600_000;
  return Math.floor((now + offset) / 86_400_000) * 86_400_000 - offset;
}
