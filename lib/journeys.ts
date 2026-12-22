// Where each page leads. Every page ends with a few next steps that follow from what the
// visitor just did, each with the reason it helps, so whichever page someone lands on,
// the rest of the app is one click away. FEATURES is also the list the "tried so far"
// meter counts.

export type FeatureId =
  | "scans" | "screener" | "map" | "stock" | "compare" | "concalls" | "results"
  | "market" | "themes" | "doctor" | "returns" | "watchlist" | "alerts";

export type Feature = { id: FeatureId; label: string; href: string; prefix: string[] };

export const FEATURES: Feature[] = [
  { id: "scans", label: "Scans", href: "/scans", prefix: ["/scans"] },
  { id: "screener", label: "Screener", href: "/screener", prefix: ["/screener"] },
  { id: "map", label: "Market map", href: "/map", prefix: ["/map"] },
  { id: "stock", label: "A stock page", href: "/stocks", prefix: ["/stock/"] },
  { id: "compare", label: "Compare two stocks", href: "/compare", prefix: ["/compare"] },
  { id: "concalls", label: "Earnings calls", href: "/concalls", prefix: ["/concalls"] },
  { id: "results", label: "Quarterly results", href: "/results", prefix: ["/results"] },
  { id: "market", label: "Market health", href: "/market", prefix: ["/market"] },
  { id: "themes", label: "Themes", href: "/themes", prefix: ["/themes"] },
  { id: "doctor", label: "Portfolio Doctor", href: "/tools/doctor", prefix: ["/tools/doctor"] },
  { id: "returns", label: "Returns time machine", href: "/tools/returns", prefix: ["/tools/returns"] },
  { id: "watchlist", label: "Watchlist", href: "/watchlist", prefix: ["/watchlist"] },
  { id: "alerts", label: "Price alerts", href: "/alerts", prefix: ["/alerts"] },
];

export const featureOf = (path: string): FeatureId | null => FEATURES.find((f) => f.prefix.some((p) => path.startsWith(p)))?.id ?? null;

export type PageId =
  | "dashboard" | "week" | "market" | "map" | "sectors" | "themes" | "theme" | "stocks"
  | "scans" | "scan" | "scan-match" | "screener" | "results" | "announcements" | "concalls"
  | "guidance" | "calendar" | "hot-stocks" | "anomalies" | "trending" | "indices"
  | "compare" | "compare-pair" | "watchlist" | "alerts"
  | "doctor" | "portfolio" | "priced-in" | "returns" | "rsi" | "stock-check" | "sip" | "tax"
  | "home";

export type Step = { to: FeatureId; why: string };

/** Three steps per page, the most natural first. */
export const NEXT: Record<PageId, Step[]> = {
  home: [
    { to: "scans", why: "See which stocks the market sorted into lists today" },
    { to: "stock", why: "Open any company and get six plain answers first" },
    { to: "concalls", why: "Read what management said, line by line" },
  ],
  dashboard: [
    { to: "scans", why: "Short lists of what is moving, each with its track record" },
    { to: "map", why: "Every stock's move today, sized by company" },
    { to: "market", why: "Are most stocks rising with the index, or only a few?" },
  ],
  week: [
    { to: "results", why: "Who reported better results than a year ago" },
    { to: "concalls", why: "Who raised or cut their targets on this season's calls" },
    { to: "scans", why: "Which stocks are setting new highs or losing strength" },
  ],
  market: [
    { to: "map", why: "See which sectors carried the market today" },
    { to: "scans", why: "Find the stocks behind the breadth figures" },
    { to: "themes", why: "Which themes are leading, from defence to railways" },
  ],
  map: [
    { to: "scans", why: "Turn today's moves into short lists you can check" },
    { to: "themes", why: "Group the moves by theme instead of sector" },
    { to: "stock", why: "Open any company you spotted for the full picture" },
  ],
  sectors: [
    { to: "themes", why: "Narrower groups, such as defence or EV makers" },
    { to: "screener", why: "Filter a sector by price, profit and debt" },
    { to: "map", why: "See the sectors side by side today" },
  ],
  themes: [
    { to: "screener", why: "Filter a theme down to its strongest companies" },
    { to: "compare", why: "Put two companies from a theme side by side" },
    { to: "watchlist", why: "Follow the ones you like with a morning email" },
  ],
  theme: [
    { to: "compare", why: "Put the two largest side by side" },
    { to: "screener", why: "Filter this theme by price, profit and debt" },
    { to: "watchlist", why: "Follow the ones you like with a morning email" },
  ],
  stocks: [
    { to: "screener", why: "Narrow 750 companies down to the few that fit you" },
    { to: "scans", why: "Ready-made lists, each with its track record" },
    { to: "compare", why: "Two companies, side by side" },
  ],
  scans: [
    { to: "screener", why: "Change any rule and build your own list" },
    { to: "stock", why: "Open a stock to see why it passed" },
    { to: "alerts", why: "Get an email when a stock you follow moves" },
  ],
  scan: [
    { to: "compare", why: "Put the top two from this list side by side" },
    { to: "screener", why: "Start from this rule and change it" },
    { to: "watchlist", why: "Save the ones worth a closer look" },
  ],
  "scan-match": [
    { to: "stock", why: "Open a match to see why it fits" },
    { to: "screener", why: "Build your own rule instead" },
    { to: "watchlist", why: "Save the matches you want to follow" },
  ],
  screener: [
    { to: "compare", why: "Put two of your results side by side" },
    { to: "watchlist", why: "Save your shortlist and get a morning email on it" },
    { to: "scans", why: "Ready-made rules, each with its track record" },
  ],
  results: [
    { to: "concalls", why: "Hear what management said about these numbers" },
    { to: "scans", why: "Fast growers and other lists built on results" },
    { to: "stock", why: "Open a company for its results in plain words" },
  ],
  announcements: [
    { to: "concalls", why: "Earnings calls, read and checked line by line" },
    { to: "results", why: "This season's results against a year ago" },
    { to: "alerts", why: "Get an email when a stock you follow moves" },
  ],
  concalls: [
    { to: "results", why: "Check the numbers behind the confident words" },
    { to: "compare", why: "Two companies' calls and figures side by side" },
    { to: "watchlist", why: "Follow companies whose targets you want to track" },
  ],
  guidance: [
    { to: "concalls", why: "The full call summaries, with what changed" },
    { to: "results", why: "Did they deliver? This quarter against a year ago" },
    { to: "watchlist", why: "Follow the companies you want to hold to their word" },
  ],
  calendar: [
    { to: "concalls", why: "Read the last call before the next results" },
    { to: "results", why: "Last quarter's results, for comparison" },
    { to: "alerts", why: "Get an email when a price moves around results" },
  ],
  "hot-stocks": [
    { to: "scans", why: "Lists that show what happened after past moves" },
    { to: "map", why: "Today's moves across the whole market" },
    { to: "stock", why: "Open a mover to see whether the business backs it" },
  ],
  anomalies: [
    { to: "scans", why: "Volume surges and gaps, with track records" },
    { to: "stock", why: "Open a stock to look for the reason" },
    { to: "alerts", why: "Get an email the next time it moves" },
  ],
  trending: [
    { to: "stock", why: "Check whether the talk matches the figures" },
    { to: "scans", why: "Lists built on figures, not chatter" },
    { to: "doctor", why: "See whether your holdings lean too far one way" },
  ],
  indices: [
    { to: "market", why: "How many stocks are behind the index" },
    { to: "map", why: "Which companies moved the index today" },
    { to: "returns", why: "What a monthly SIP in the index would have made" },
  ],
  compare: [
    { to: "stock", why: "The full picture of either company" },
    { to: "concalls", why: "What each management said last" },
    { to: "watchlist", why: "Follow the one you prefer" },
  ],
  "compare-pair": [
    { to: "concalls", why: "What each management said last" },
    { to: "returns", why: "What each would have made you over the years" },
    { to: "watchlist", why: "Follow the one you prefer, with a morning email" },
  ],
  watchlist: [
    { to: "alerts", why: "Get an email when a price crosses your level" },
    { to: "doctor", why: "Check the whole list for concentration and weak spots" },
    { to: "concalls", why: "What management said at your companies" },
  ],
  alerts: [
    { to: "watchlist", why: "Follow companies with a morning email" },
    { to: "doctor", why: "Check what you hold for weak spots" },
    { to: "scans", why: "Find the next stock worth an alert" },
  ],
  doctor: [
    { to: "compare", why: "Weigh a holding against its closest rival" },
    { to: "returns", why: "What your holdings would have made against the Nifty" },
    { to: "watchlist", why: "Follow your holdings with a morning email" },
  ],
  portfolio: [
    { to: "doctor", why: "A plain-words check-up of the same holdings" },
    { to: "compare", why: "Weigh a holding against its closest rival" },
    { to: "alerts", why: "Get an email when a holding moves" },
  ],
  "priced-in": [
    { to: "stock", why: "Check the company's own growth on its page" },
    { to: "results", why: "Did last quarter keep up with that growth?" },
    { to: "compare", why: "Is its rival priced for less?" },
  ],
  returns: [
    { to: "doctor", why: "Check what you hold today" },
    { to: "compare", why: "Two companies' past returns side by side" },
    { to: "scans", why: "Lists that show what happened after each signal" },
  ],
  rsi: [
    { to: "scans", why: "RSI and other price scans, with track records" },
    { to: "stock", why: "Open a stock to see whether the business backs the move" },
    { to: "alerts", why: "Get an email when it moves" },
  ],
  "stock-check": [
    { to: "stock", why: "The full stock page, with six plain answers first" },
    { to: "compare", why: "Check it against its closest rival" },
    { to: "watchlist", why: "Follow it with a morning email" },
  ],
  sip: [
    { to: "returns", why: "What a real SIP in a stock or the Nifty made" },
    { to: "doctor", why: "Check the holdings you already have" },
    { to: "themes", why: "Ideas grouped by theme" },
  ],
  tax: [
    { to: "doctor", why: "Check your holdings before you sell" },
    { to: "returns", why: "What each holding made you" },
    { to: "alerts", why: "Get an email when a price reaches your level" },
  ],
};
