// What the site offers, one feature a day: a post that explains it and a short
// screen recording of someone using it on the live site (recorded by
// scripts/marketing/run.mts with Playwright, on our own pages only).
import { campaignFor } from "./links";
import { shortDay } from "./text";
import type { Story } from "./types";

export type DemoStep =
  | { do: "goto"; path: string }
  /** Types into the field with this label (or aria-label), a key at a time so viewers see it. */
  | { do: "type"; label: string; text: string }
  /** Replaces a number or date field's value. */
  | { do: "fill"; label: string; value: string }
  | { do: "click"; role: "button" | "link"; name: string }
  | { do: "press"; key: string }
  | { do: "wait"; ms: number }
  /** Scrolls down this many pixels, gently. */
  | { do: "scroll"; px: number }
  /** Waits until the address contains this, for steps that move to another page. */
  | { do: "waitUrl"; contains: string };

export type Offering = {
  id: string;
  name: string;
  path: string;
  headline: string;
  /** Video title, under 90 characters: what a viewer gets, said plainly. */
  hook: string;
  points: string[];
  cta: string;
  tags: string[];
  demo: DemoStep[];
  /** Points for the picture when `points` has Hindi letters, which the picture tool cannot join correctly. */
  cardPoints?: string[];
};

const read = (px: number): DemoStep[] => [{ do: "wait", ms: 1500 }, { do: "scroll", px }, { do: "wait", ms: 1200 }];

export const OFFERINGS: Offering[] = [
  {
    id: "hindi-search", name: "Typed search in Hindi", path: "/screener",
    headline: "Describe the stocks you want in Hindi, and get the list with the exact filters it used.",
    hook: "Find NSE stocks by typing in Hindi, free",
    points: [
      "Type \"कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है\" and the screener turns it into filters you can see and change.",
      "Works in English, Hindi and Hinglish, across about 750 NSE companies.",
      "Free, and no login needed.",
    ],
    cardPoints: ["Type a sentence in Hindi, and see the filters it becomes.", "Change any filter you like.", "Works in English, Hindi and Hinglish, for about 750 NSE companies."],
    cta: "Try your own sentence:",
    tags: ["StockScreener", "NSE", "Hindi"],
    demo: [{ do: "goto", path: "/screener" }, { do: "type", label: "Describe the stocks you are looking for", text: "कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है" }, { do: "click", role: "button", name: "Find" }, { do: "waitUrl", contains: "/screener?" }, { do: "wait", ms: 2500 }, ...read(700), ...read(700)],
  },
  {
    id: "english-search", name: "Typed search in English", path: "/screener",
    headline: "\"Defence stocks where management expects strong growth\": type it, and see the list and the rule behind it.",
    hook: "Type the stocks you want, get the list and the rule behind it",
    points: [
      "Plain sentences become filters for sector, growth, debt, valuation and what management said on its last call.",
      "Every filter is shown, so you can see why each company is on the list.",
      "Free, and no login needed.",
    ],
    cta: "Try your own sentence:",
    tags: ["StockScreener", "NSE", "Investing"],
    demo: [{ do: "goto", path: "/screener" }, { do: "type", label: "Describe the stocks you are looking for", text: "defence stocks where management expects strong growth" }, { do: "click", role: "button", name: "Find" }, { do: "waitUrl", contains: "/screener?" }, { do: "wait", ms: 2500 }, ...read(700), ...read(700)],
  },
  {
    id: "hinglish-search", name: "Typed search in Hinglish", path: "/screener",
    headline: "\"sasti railway stocks jinka profit badh raha hai\": the screener understands Hinglish too.",
    hook: "A stock screener that understands Hinglish",
    points: [
      "Write the way you talk. The screener shows the filters it picked, and you can change any of them.",
      "Covers about 750 NSE companies, with results updated through the day.",
      "Free, and no login needed.",
    ],
    cta: "Try your own sentence:",
    tags: ["StockScreener", "NSE", "Railways"],
    demo: [{ do: "goto", path: "/screener" }, { do: "type", label: "Describe the stocks you are looking for", text: "sasti railway stocks jinka profit badh raha hai" }, { do: "click", role: "button", name: "Find" }, { do: "waitUrl", contains: "/screener?" }, { do: "wait", ms: 2500 }, ...read(700), ...read(700)],
  },
  {
    id: "scan-record", name: "Scans with a track record", path: "/scans/fresh-52-week-highs",
    headline: "Every price scan shows how its stocks did over the next month, against a stock picked at random.",
    hook: "Does this stock scan beat a random pick? See its record",
    points: [
      "46 ready-made scans, each with its exact rule written out.",
      "Price scans are replayed on a year of prices, including the ones that did no better than chance.",
      "See which stocks are new on each list this week.",
    ],
    cta: "See the scans and their records:",
    tags: ["NSE", "StockScreener", "Backtest"],
    demo: [{ do: "goto", path: "/scans/fresh-52-week-highs" }, ...read(600), ...read(800), ...read(800)],
  },
  {
    id: "concalls", name: "Earnings calls in three lines", path: "/concalls",
    headline: "Every company's latest earnings call in three lines, and each line opens to the exact words behind it.",
    hook: "Every earnings call in three lines, free",
    points: [
      "See who raised or cut their own outlook, and which questions management did not answer.",
      "Search across what was said on every call we have read.",
      "Summaries are written with AI and checked against the company's own transcript.",
    ],
    cta: "Read the latest calls:",
    tags: ["EarningsCall", "Results", "NSE"],
    demo: [{ do: "goto", path: "/concalls" }, ...read(700), ...read(700), ...read(700)],
  },
  {
    id: "market-map", name: "The market map", path: "/map",
    headline: "Every large NSE company as one box, sized by value and coloured by its move.",
    hook: "The NSE market on one screen",
    points: [
      "Spot at a glance which sectors moved and which companies led.",
      "Switch between today, the week, the month and longer.",
      "Tap any box to open the company.",
    ],
    cta: "Open the map:",
    tags: ["Nifty", "StockMarketIndia", "Heatmap"],
    demo: [{ do: "goto", path: "/map" }, { do: "wait", ms: 3500 }, ...read(600), ...read(600)],
  },
  {
    id: "stock-page", name: "One company on one page", path: "/stock/TCS",
    headline: "A company's price, results, health score, latest call and how it compares with its sector, on one page.",
    hook: "Everything about one company on one page",
    points: [
      "Results by quarter and year, a nine-question health score, and the growth its price assumes.",
      "What management expects, with the filings to read.",
      "No login needed to read any of it.",
    ],
    cta: "See it for any company:",
    tags: ["NSE", "StockAnalysis", "TCS"],
    demo: [{ do: "goto", path: "/stock/TCS" }, ...read(700), ...read(900), ...read(900), ...read(900)],
  },
  {
    id: "capital-gains", name: "Capital gains tax calculator", path: "/tools/capital-gains-tax-calculator",
    headline: "Sold shares this year? Work out your capital gains tax in a few seconds.",
    hook: "Sold shares this year? Work out your tax in seconds",
    points: [
      "Short- and long-term gains on listed shares, with the yearly exemption.",
      "Enter purchase and sale prices, dates and quantity. Nothing to sign up for.",
      "Shows the working, not just the total.",
    ],
    cta: "Work out yours:",
    tags: ["CapitalGains", "Tax", "PersonalFinance"],
    demo: [{ do: "goto", path: "/tools/capital-gains-tax-calculator" }, { do: "wait", ms: 1500 }, { do: "fill", label: "Buy price (₹ per share)", value: "420" }, { do: "fill", label: "Sell price (₹ per share)", value: "780" }, { do: "fill", label: "Quantity", value: "200" }, ...read(600), ...read(500)],
  },
  {
    id: "sip-calculator", name: "Step-up SIP calculator", path: "/tools/sip-calculator",
    headline: "What does a monthly SIP that rises every year add up to? Change the numbers and see.",
    hook: "What a step-up SIP adds up to, year by year",
    points: [
      "Monthly amount, a one-time amount, the return you assume, years and a yearly step-up.",
      "Shows what you put in against what it may grow to, year by year.",
      "The return is your assumption, not a promise.",
    ],
    cta: "Try your numbers:",
    tags: ["SIP", "MutualFunds", "PersonalFinance"],
    demo: [{ do: "goto", path: "/tools/sip-calculator" }, { do: "wait", ms: 1500 }, { do: "fill", label: "Monthly SIP (₹)", value: "5000" }, { do: "fill", label: "Years", value: "15" }, { do: "fill", label: "Yearly SIP increase (%)", value: "10" }, ...read(600), ...read(500)],
  },
  {
    id: "past-returns", name: "Past returns calculator", path: "/tools/returns",
    headline: "\"If I had invested in this stock five years ago\": see what it would be worth today, one time or every month.",
    hook: "Invested five years ago? See what it would be worth today",
    points: [
      "Compare a lump sum with a monthly SIP in the same stock, against the Nifty.",
      "Shows the worst fall along the way, not just the ending value.",
      "Past returns do not predict future ones.",
    ],
    cta: "Check a stock:",
    tags: ["NSE", "Investing", "Returns"],
    demo: [{ do: "goto", path: "/tools/returns" }, { do: "wait", ms: 1500 }, { do: "click", role: "button", name: "5 years" }, { do: "wait", ms: 1500 }, ...read(600), ...read(600)],
  },
  {
    id: "ai-connector", name: "Connect Claude or ChatGPT", path: "/connect",
    headline: "Ask Claude or ChatGPT about NSE stocks, and let it read our scans and their track records.",
    hook: "Ask Claude or ChatGPT about NSE stocks, with the site's data",
    points: [
      "A read-only connector: your assistant gets our lists and ratings instead of guessing.",
      "It can tell you when a scan did no better than chance.",
      "Free, with no key to manage.",
    ],
    cta: "Set it up in a minute:",
    tags: ["AI", "Claude", "NSE"],
    demo: [{ do: "goto", path: "/connect" }, ...read(700), ...read(700)],
  },
];

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

/** The feature for a given day, cycling through the list so each comes round every couple of weeks. */
export const offeringFor = (date: string): Offering => OFFERINGS[((dayNumber(date) % OFFERINGS.length) + OFFERINGS.length) % OFFERINGS.length];

export function offeringStory(o: Offering, date: string): Story {
  const card = {
    kicker: `Free on Stockaar · ${shortDay(date)}`,
    title: o.name,
    note: o.headline.length > 150 ? `${o.headline.slice(0, 147)}…` : o.headline,
    table: { head: ["What you get"], align: ["left"] as ("left" | "right")[], rows: (o.cardPoints ?? o.points).map((p) => ({ cells: [p] })) },
  };
  return {
    id: "offering",
    slot: "midday",
    date,
    path: o.path,
    headline: o.headline,
    hook: o.hook,
    points: o.points,
    cta: o.cta,
    method: ["Stockaar is a free research site for NSE stocks, built by one person in India. It shows the rule behind every list and how each scan did before, including when it did no better than chance."],
    tags: o.tags,
    card,
    alt: `${card.kicker}. ${o.name}. ${o.headline}`,
    covers: { offering: o.id },
  };
}

export const offeringCampaign = (o: Offering, date: string) => campaignFor(`offering_${o.id}`, date);
