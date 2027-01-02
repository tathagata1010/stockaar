// Where each page leads. Every page ends with a few next steps that follow from what the
// visitor just did, each with the reason it helps, so whichever page someone lands on,
// the rest of the app is one click away. FEATURES is also the list the "tried so far"
// meter counts.

export type FeatureId =
  | "scans" | "screener" | "map" | "stock" | "compare" | "concalls" | "results"
  | "market" | "mood" | "rotation" | "volume" | "shapes" | "themes" | "investors" | "materials" | "doctor" | "returns" | "watchlist" | "alerts" | "watch"
  | "flows" | "futures" | "world" | "play" | "basket" | "dots" | "you" | "funds" | "calculators" | "today" | "ipos";

export type Feature = { id: FeatureId; label: string; href: string; prefix: string[] };

export const FEATURES: Feature[] = [
  { id: "scans", label: "Scans", href: "/scans", prefix: ["/scans"] },
  { id: "screener", label: "Screener", href: "/screener", prefix: ["/screener"] },
  { id: "map", label: "Market map", href: "/map", prefix: ["/map"] },
  { id: "watch", label: "Company stories", href: "/watch", prefix: ["/watch"] },
  { id: "stock", label: "A stock page", href: "/stocks", prefix: ["/stock/"] },
  { id: "compare", label: "Compare companies", href: "/compare", prefix: ["/compare"] },
  { id: "concalls", label: "Earnings calls", href: "/concalls", prefix: ["/concalls"] },
  { id: "results", label: "Quarterly results", href: "/results", prefix: ["/results"] },
  { id: "market", label: "Market health", href: "/market", prefix: ["/market"] },
  { id: "mood", label: "Market mood", href: "/mood", prefix: ["/mood", "/valuation"] },
  { id: "rotation", label: "Sector rotation", href: "/rotation", prefix: ["/rotation", "/indices", "/etfs"] },
  { id: "flows", label: "Who is buying", href: "/flows", prefix: ["/flows"] },
  { id: "futures", label: "Futures and options", href: "/futures", prefix: ["/futures"] },
  { id: "ipos", label: "IPO corner", href: "/ipos", prefix: ["/ipos"] },
  { id: "world", label: "World markets", href: "/world", prefix: ["/world"] },
  { id: "play", label: "Guess the company", href: "/play", prefix: ["/play"] },
  { id: "dots", label: "Connect the dots", href: "/dots", prefix: ["/dots"] },
  { id: "today", label: "Today's cards", href: "/today", prefix: ["/today"] },
  { id: "you", label: "Made for you", href: "/you", prefix: ["/you"] },
  { id: "funds", label: "Mutual funds", href: "/funds", prefix: ["/funds"] },
  { id: "calculators", label: "Calculators", href: "/calculators", prefix: ["/calculators", "/tools/sip-calculator", "/tools/capital-gains-tax-calculator"] },
  { id: "basket", label: "Build a basket", href: "/tools/basket", prefix: ["/tools/basket"] },
  { id: "volume", label: "Volume and delivery", href: "/volume", prefix: ["/volume"] },
  { id: "shapes", label: "Draw a chart", href: "/shapes", prefix: ["/shapes"] },
  { id: "themes", label: "Themes", href: "/themes", prefix: ["/themes"] },
  { id: "investors", label: "Big investors", href: "/investors", prefix: ["/investors"] },
  { id: "materials", label: "Raw materials", href: "/materials", prefix: ["/materials"] },
  { id: "doctor", label: "Portfolio Doctor", href: "/tools/doctor", prefix: ["/tools/doctor"] },
  { id: "returns", label: "Returns time machine", href: "/tools/returns", prefix: ["/tools/returns"] },
  { id: "watchlist", label: "Watchlist", href: "/watchlist", prefix: ["/watchlist", "/saved"] },
  { id: "alerts", label: "Price alerts", href: "/alerts", prefix: ["/alerts"] },
];

export const featureOf = (path: string): FeatureId | null => FEATURES.find((f) => f.prefix.some((p) => path.startsWith(p)))?.id ?? null;

export type PageId =
  | "dashboard" | "week" | "market" | "map" | "sectors" | "themes" | "theme" | "stocks"
  | "scans" | "scan" | "scan-match" | "screener" | "results" | "announcements" | "concalls"
  | "guidance" | "calendar" | "hot-stocks" | "anomalies" | "trending" | "indices"
  | "compare" | "compare-pair" | "investors" | "investor" | "materials" | "watchlist" | "alerts"
  | "doctor" | "portfolio" | "priced-in" | "returns" | "rsi" | "stock-check"
  | "mood" | "rotation" | "valuation" | "volume" | "etfs" | "shapes"
  | "news" | "reader" | "stock" | "home" | "watch"
  | "flows" | "futures" | "world" | "warnings" | "play" | "basket" | "year" | "dots" | "you"
  | "today" | "funds" | "fund" | "fund-list" | "fund-compare" | "calculators" | "calculator" | "pictures" | "ipos" | "ipo";

/** The five steps of looking into a stock. Every tool belongs to one, and every page shows which one it is part of. */
export type StageId = "market" | "find" | "read" | "weigh" | "keep";
export const PATH: { id: StageId; name: string; does: string; tools: FeatureId[] }[] = [
  { id: "market", name: "Market", does: "See how the market is doing", tools: ["market", "mood", "flows", "futures", "world", "rotation", "map", "volume", "ipos"] },
  { id: "find", name: "Find", does: "Find stocks and funds worth a look", tools: ["today", "you", "watch", "dots", "play", "scans", "screener", "funds", "shapes", "themes", "investors"] },
  { id: "read", name: "Read", does: "Read up on a company", tools: ["stock", "concalls", "results", "materials"] },
  { id: "weigh", name: "Check", does: "Check it against others", tools: ["compare", "basket", "returns", "calculators"] },
  { id: "keep", name: "Follow", does: "Keep an eye on it", tools: ["watchlist", "alerts", "doctor"] },
];
/** Pages that are not a tool of their own. */
const ALSO: Partial<Record<PageId, StageId>> = {
  dashboard: "market", week: "market", sectors: "market", indices: "market", valuation: "market", etfs: "market",
  theme: "find", stocks: "find", scan: "find", "scan-match": "find", "hot-stocks": "find", anomalies: "find", trending: "find", investor: "find", rsi: "find",
  announcements: "read", guidance: "read", calendar: "read", news: "read", reader: "read",
  warnings: "read", year: "market", pictures: "market",
  "compare-pair": "weigh", "priced-in": "weigh", "stock-check": "weigh", portfolio: "keep",
  fund: "read", "fund-list": "find", "fund-compare": "weigh", calculator: "weigh", ipo: "market",
};
export const stageOf = (page: PageId): StageId | null => ALSO[page] ?? PATH.find((s) => (s.tools as string[]).includes(page))?.id ?? null;

export type Step = { to: FeatureId; why: string };

/** Three steps per page, the most natural first. */
export const NEXT: Record<PageId, Step[]> = {
  flows: [
    { to: "futures", why: "The same bets, stock by stock" },
    { to: "mood", why: "Fear or greed in one number, and what usually followed" },
    { to: "investors", why: "Which large investors bought what, by name" },
  ],
  ipos: [
    { to: "flows", why: "Whether big funds are putting money in or taking it out" },
    { to: "returns", why: "What older listings became over the years" },
    { to: "watch", why: "Listed companies, told in under a minute each" },
  ],
  futures: [
    { to: "flows", why: "Who holds these bets: foreign funds, or everyone else" },
    { to: "volume", why: "Whether shares were bought to keep as well" },
    { to: "stock", why: "Open a stock to see whether the business backs the bet" },
  ],
  world: [
    { to: "flows", why: "What foreign funds did in India today" },
    { to: "materials", why: "Oil, gold and the dollar, and who they affect here" },
    { to: "market", why: "How many Indian stocks share the move" },
  ],
  warnings: [
    { to: "stock", why: "Open one to see the reasons beside its figures" },
    { to: "doctor", why: "Check whether something you hold is on a warning list" },
    { to: "scans", why: "Our own warning lists, from the accounts" },
  ],
  dots: [
    { to: "play", why: "One company hidden behind its own figures" },
    { to: "investors", why: "Everything one owner holds, and what they bought" },
    { to: "themes", why: "Companies that rise and fall on the same story" },
  ],
  today: [
    { to: "you", why: "Others like the companies you open" },
    { to: "watch", why: "Twelve companies from today, under a minute each" },
    { to: "play", why: "One hidden company a day, six clues" },
  ],
  you: [
    { to: "stock", why: "Open one that looks right. This page learns from it" },
    { to: "watch", why: "Twelve companies from today, under a minute each" },
    { to: "scans", why: "Ready-made lists, with the ones that fit you marked" },
  ],
  play: [
    { to: "dots", why: "Today's other puzzle: get from one company to another" },
    { to: "watch", why: "Twelve companies from today, under a minute each" },
    { to: "compare", why: "Put today's answer beside its closest rival" },
  ],
  basket: [
    { to: "doctor", why: "Check the same companies for risks" },
    { to: "compare", why: "Put them side by side on growth, debt and price" },
    { to: "returns", why: "Go back further than a year" },
  ],
  pictures: [
    { to: "scans", why: "Every list behind these pictures, with its rule" },
    { to: "play", why: "A puzzle a day your group can race on" },
    { to: "today", why: "The day in a few cards, for yourself" },
  ],
  year: [
    { to: "rotation", why: "Ten years of sectors, raced against each other" },
    { to: "watch", why: "The same, for any company" },
    { to: "market", why: "The year week by week, with every company as a dot" },
  ],
  watch: [
    { to: "stock", why: "Every company has a story like these on its own page" },
    { to: "scans", why: "The lists today's companies came from, with track records" },
    { to: "compare", why: "Put two of them side by side" },
  ],
  news: [
    { to: "stock", why: "Open a company to see whether its figures match the story" },
    { to: "concalls", why: "Hear it from the management itself" },
    { to: "volume", why: "See whether people acted on the news" },
  ],
  reader: [
    { to: "stock", why: "Check the story against the company's figures" },
    { to: "concalls", why: "Hear it from the management itself" },
    { to: "alerts", why: "Get an email if the price moves on it" },
  ],
  stock: [
    { to: "compare", why: "Put it beside its closest rival" },
    { to: "concalls", why: "Who else raised or cut their targets this season" },
    { to: "watchlist", why: "Follow it with a morning email" },
  ],
  materials: [
    { to: "stock", why: "Open a company to see which prices affect it" },
    { to: "concalls", why: "Read what managements said about their costs" },
    { to: "results", why: "See whose profit has already felt the change" },
  ],
  investors: [
    { to: "stock", why: "Open a company they own and see all its large owners" },
    { to: "compare", why: "Put two or more of their holdings side by side" },
    { to: "scans", why: "See which of today's lists their stocks appear in" },
  ],
  investor: [
    { to: "compare", why: "Put two or more of these holdings side by side" },
    { to: "concalls", why: "Read what the managements of these companies expect" },
    { to: "watchlist", why: "Follow the ones that interest you with a morning email" },
  ],
  home: [
    { to: "watch", why: "Twelve companies from today, under a minute each" },
    { to: "stock", why: "Open any company and get six plain answers first" },
    { to: "concalls", why: "Read what management said, line by line" },
  ],
  dashboard: [
    { to: "watch", why: "Twelve companies from today, under a minute each" },
    { to: "rotation", why: "Which sectors lead, and which are losing pace" },
    { to: "shapes", why: "Draw a chart and find the stocks that match" },
  ],
  week: [
    { to: "results", why: "Who reported better results than a year ago" },
    { to: "concalls", why: "Who raised or cut their targets on this season's calls" },
    { to: "scans", why: "Which stocks are setting new highs or losing strength" },
  ],
  market: [
    { to: "mood", why: "Fear or greed in one number, and what usually followed" },
    { to: "flows", why: "Who is buying, and which way each side is betting" },
    { to: "rotation", why: "See which sectors carry the market and which are fading" },
  ],
  mood: [
    { to: "rotation", why: "See which sectors the money is moving to" },
    { to: "market", why: "How many stocks share the move" },
    { to: "returns", why: "What a monthly SIP made through past scares" },
  ],
  rotation: [
    { to: "themes", why: "Open a leading theme and see its companies" },
    { to: "map", why: "The same sectors, stock by stock, today" },
    { to: "mood", why: "Is the whole market fearful or greedy?" },
  ],
  valuation: [
    { to: "mood", why: "Price is one half. See how greedy the market feels" },
    { to: "scans", why: "Companies with a low price for their profit" },
    { to: "returns", why: "What a SIP begun at past highs is worth now" },
  ],
  volume: [
    { to: "scans", why: "Today's stocks bought to keep, and quiet buying" },
    { to: "investors", why: "Which large investors were buying" },
    { to: "stock", why: "Open a stock to look for the reason" },
  ],
  etfs: [
    { to: "funds", why: "Index funds that follow the same index, by cost" },
    { to: "rotation", why: "See which index is leading before you pick a fund" },
    { to: "mood", why: "Is the market fearful or greedy now?" },
  ],
  shapes: [
    { to: "stock", why: "Open a match to see whether the business backs the chart" },
    { to: "scans", why: "Ready-made chart scans, each with its track record" },
    { to: "volume", why: "Check whether volume came with the move" },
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
    { to: "ipos", why: "Companies coming to the market, and how the last 100 did" },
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
    { to: "rotation", why: "See this index against the others on one map" },
    { to: "mood", why: "Is the market fearful or greedy now?" },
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
  funds: [
    { to: "calculators", why: "What a SIP, a loan or a goal comes to, in rupees" },
    { to: "investors", why: "The companies each fund house owns" },
    { to: "returns", why: "The same SIP in a single share" },
  ],
  ipo: [
    { to: "ipos", why: "The last hundred listings in one picture, and what is open now" },
    { to: "flows", why: "Whether big funds are putting money in or taking it out" },
    { to: "returns", why: "What older listings became over the years" },
  ],
  fund: [
    { to: "funds", why: "The others of its kind, and every kind" },
    { to: "calculators", why: "Plan a SIP, or see what its charges take" },
    { to: "investors", why: "The companies each fund house owns" },
  ],
  "fund-list": [
    { to: "funds", why: "Every fund as a dot, sorted four ways" },
    { to: "calculators", why: "What a SIP comes to at any return" },
    { to: "rotation", why: "Which sectors and indices lead now" },
  ],
  "fund-compare": [
    { to: "calculators", why: "What the difference in charges comes to" },
    { to: "compare", why: "The same, for two companies" },
    { to: "investors", why: "What each fund house owns" },
  ],
  calculators: [
    { to: "funds", why: "What a SIP in a real fund has made" },
    { to: "returns", why: "What a real SIP in a stock or the Nifty made" },
    { to: "doctor", why: "Check the holdings you already have" },
  ],
  calculator: [
    { to: "calculators", why: "Loans, tax, savings and retirement" },
    { to: "funds", why: "What a SIP in a real fund has made" },
    { to: "returns", why: "What a real SIP in a stock or the Nifty made" },
  ],
};

export type Deeper = { label: string; why: string; href: string };

/** What regulars do with each tool next. Shown once someone has settled into it. */
export const DEEPER: Record<FeatureId, Deeper[]> = {
  ipos: [
    { label: "Every listing of the past year", why: "Sorted by what became of it", href: "/ipos#all" },
    { label: "The odds of getting shares", why: "A draw for a hundred people", href: "/ipos#chance" },
    { label: "Shares the exchange is watching", why: "Where new listings sometimes end up", href: "/warnings" },
  ],
  flows: [
    { label: "Futures, stock by stock", why: "Where new buyers and new sellers are", href: "/futures" },
    { label: "Fear or greed in one number", why: "And what usually came after", href: "/mood" },
    { label: "Institutions buying", why: "Filter by change in their stake", href: "/screener?instNetMin=25" },
  ],
  futures: [
    { label: "Who holds these bets", why: "Foreign funds against everyone else", href: "/flows" },
    { label: "Shares NSE is watching", why: "Including those leaving futures and options", href: "/warnings" },
    { label: "Unusual volume, stock by stock", why: "Were shares bought to keep as well?", href: "/volume" },
  ],
  world: [
    { label: "Oil, gold and the dollar", why: "And the Indian companies they affect", href: "/materials" },
    { label: "What foreign funds did today", why: "Bought and sold, in rupees", href: "/flows" },
    { label: "Every Indian index", why: "One week to one year", href: "/indices" },
  ],
  dots: [
    { label: "Guess the company", why: "A new one every day, in six clues", href: "/play" },
    { label: "Who owns what", why: "Search any investor named in the filings", href: "/investors" },
    { label: "Beside its closest rival", why: "Growth, debt and price, line by line", href: "/compare" },
  ],
  today: [
    { label: "What it has learnt", why: "And how to correct it", href: "/today#learnt" },
    { label: "Guess the company", why: "One hidden behind its own figures", href: "/play" },
    { label: "Pick blind", why: "Two companies, no names", href: "/you#blind" },
  ],
  you: [
    { label: "Pick blind", why: "Two companies, no names, five times a day", href: "/you#blind" },
    { label: "Correct what it learnt", why: "Switch off anything that is not you", href: "/you#look" },
    { label: "Since you looked", why: "How each company did after you opened it", href: "/you#since" },
  ],
  play: [
    { label: "Watch today's twelve", why: "Good practice for tomorrow's riddle", href: "/watch" },
    { label: "Every company, A to Z", why: "Each with its own story", href: "/stocks" },
    { label: "The largest companies on one map", why: "Learn who is big in each sector", href: "/map" },
  ],
  basket: [
    { label: "Check it for risks", why: "Too much in one place is easy to miss", href: "/tools/doctor" },
    { label: "Ready-made baskets", why: "33 themes, each against the Nifty", href: "/themes" },
    { label: "Further back than a year", why: "The same money, year by year", href: "/tools/returns" },
  ],
  watch: [
    { label: "Watch any company's story", why: "Tap the ring round the logo on its page", href: "/stocks" },
    { label: "See the lists they came from", why: "Each with what happened next in the past", href: "/scans" },
    { label: "Read the calls behind the raised targets", why: "Set beside what they said last time", href: "/concalls?change=raised" },
  ],
  scans: [
    { label: "Check one stock against every scan", why: "See all the lists it is on at once", href: "/scans/match" },
    { label: "Read a scan's track record", why: "What such stocks did next, beside any stock", href: "/scans/strength-leaders" },
    { label: "Look at the warning lists", why: "Accounts to ask about, heavy debt, profit without cash", href: "/scans/accounts-to-question" },
  ],
  screener: [
    { label: "Type what you want", why: "In English or Hindi. The filters fill themselves in", href: "/screener" },
    { label: "Growth the price has not counted", why: "Companies growing faster than their price assumes", href: "/screener?impliedMax=8&profit3Min=12&roceMin=15" },
    { label: "Filter inside one theme", why: "Start from defence, railways or EVs", href: "/themes" },
  ],
  map: [
    { label: "Open the rotation map", why: "Which of these sectors keep leading", href: "/rotation" },
    { label: "Unusual volume, stock by stock", why: "Where the money behind the move went", href: "/volume" },
    { label: "Every index and its return", why: "Broad, sector, theme and style", href: "/indices" },
  ],
  stock: [
    { label: "Compare it with its closest peers", why: "Up to eight, on growth, debt and price", href: "/compare" },
    { label: "What growth is the price counting on?", why: "Then judge whether that is likely", href: "/tools/priced-in" },
    { label: "Every list one stock is on", why: "Good signs and warnings together", href: "/scans/match" },
  ],
  compare: [
    { label: "Put eight side by side", why: "A whole industry on one screen", href: "/compare" },
    { label: "Which would have paid more?", why: "The same money in each, year by year", href: "/tools/returns" },
    { label: "What each price expects", why: "The dearer one may need far more growth", href: "/tools/priced-in" },
  ],
  concalls: [
    { label: "Who raised their targets", why: "Set beside what they said last time", href: "/concalls?change=raised" },
    { label: "Who cut them", why: "Often said quietly, and late in the call", href: "/concalls?change=cut" },
    { label: "Search what was said", why: "Try a word such as capacity or exports", href: "/concalls?q=capacity" },
  ],
  results: [
    { label: "Best quarter of the year", why: "Sales and profit above the last three", href: "/scans/best-quarter" },
    { label: "Who reports next", why: "Result dates, day by day", href: "/calendar" },
    { label: "Profit that is not arriving as cash", why: "A reason to read the accounts", href: "/scans/profit-without-cash" },
  ],
  market: [
    { label: "Fear or greed in one number", why: "And what usually came after", href: "/mood" },
    { label: "Is the market expensive?", why: "Every index against its own past", href: "/valuation" },
    { label: "The week in a few numbers", why: "Five sessions, read in a minute", href: "/week" },
  ],
  mood: [
    { label: "Is the market expensive?", why: "Mood is one half, price is the other", href: "/valuation" },
    { label: "How many stocks share the move", why: "A rise few stocks join is weaker", href: "/market" },
    { label: "A SIP through past scares", why: "What monthly investing did", href: "/tools/returns" },
  ],
  rotation: [
    { label: "The same map for themes", why: "Defence, PSU, EV and more", href: "/rotation?show=themes" },
    { label: "Funds that follow an index", why: "And which are easy to sell", href: "/etfs" },
    { label: "Every index and its return", why: "One week to one year", href: "/indices" },
  ],
  volume: [
    { label: "Bought to keep", why: "Price up and more shares held than usual", href: "/scans/bought-to-keep" },
    { label: "Quiet buying", why: "More held all week while the price stood still", href: "/scans/quiet-buying" },
    { label: "Sold in earnest", why: "Price down and the selling was real", href: "/scans/sold-in-earnest" },
  ],
  shapes: [
    { label: "Find a cup", why: "A fall, a slow turn, and back up", href: "/shapes?d=zvqmhda6421001246adhmqvz" },
    { label: "Find a flat base that broke out", why: "Quiet, then a sharp rise", href: "/shapes?d=432344323433345448chmqvz" },
    { label: "Candle patterns", why: "Hammer, engulfing and others, with records", href: "/scans/hammer" },
  ],
  themes: [
    { label: "Themes on the rotation map", why: "Which are gaining and which are fading", href: "/rotation?show=themes" },
    { label: "Business groups", why: "Tata, Adani, Bajaj and others", href: "/themes" },
    { label: "Calls that mention a theme", why: "What managements say about it", href: "/concalls?theme=defence" },
  ],
  investors: [
    { label: "Promoters buying their own shares", why: "On the exchange, in six months", href: "/scans/promoters-buying" },
    { label: "Promoters selling", why: "The other side of the same filings", href: "/scans/promoters-selling" },
    { label: "Institutions buying", why: "Filter by change in their stake", href: "/screener?instNetMin=25" },
  ],
  materials: [
    { label: "What managements said on costs", why: "Search the calls for raw material", href: "/concalls?q=raw%20material" },
    { label: "Whose margins are improving", why: "Often the first place a price change shows", href: "/scans/margins-improving" },
    { label: "Sectors on the rotation map", why: "Has the market noticed yet?", href: "/rotation" },
  ],
  doctor: [
    { label: "Your real yearly return", why: "From your broker's file, beside the Nifty", href: "/tools/portfolio" },
    { label: "Tax before you sell", why: "Short and long term capital gains", href: "/tools/capital-gains-tax-calculator" },
    { label: "Warning lists", why: "Is something you hold on one?", href: "/scans/accounts-to-question" },
  ],
  funds: [
    { label: "Find a fund", why: "By kind, house, cost, size and return", href: "/funds/find" },
    { label: "Index funds, cheapest first", why: "They hold the same shares, so cost decides", href: "/funds/find?group=index&sort=cost" },
    { label: "What charges take", why: "A direct plan against a regular one", href: "/calculators/fund-fees" },
  ],
  calculators: [
    { label: "Loan EMI", why: "And how much of it is interest", href: "/calculators/emi" },
    { label: "Old or new tax regime", why: "Which one leaves you more", href: "/calculators/income-tax" },
    { label: "Retirement", why: "How much is enough", href: "/calculators/retirement" },
  ],
  returns: [
    { label: "Plan a SIP", why: "With a yearly step-up", href: "/tools/sip-calculator" },
    { label: "What is the price counting on now?", why: "The past is known. This is the next part", href: "/tools/priced-in" },
    { label: "Tax on the gain", why: "What would be left after selling", href: "/tools/capital-gains-tax-calculator" },
  ],
  watchlist: [
    { label: "Set a price alert", why: "So you need not keep checking", href: "/alerts" },
    { label: "Compare what you follow", why: "Up to eight side by side", href: "/compare" },
    { label: "Check them together for risk", why: "Too much in one place is easy to miss", href: "/tools/doctor" },
  ],
  alerts: [
    { label: "Follow the company too", why: "Its results and calls in a morning email", href: "/watchlist" },
    { label: "Who reports next", why: "Prices move most around results", href: "/calendar" },
    { label: "Levels people watch", why: "Highs, lows and averages on each stock page", href: "/stocks" },
  ],
};
