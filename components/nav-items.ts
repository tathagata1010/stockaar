import {
  Ticket, GalleryVerticalEnd, Calculator, Compass, Waypoints, Activity, ArrowLeftRight, BadgeIndianRupee, CandlestickChart, Globe, Puzzle, ShieldAlert, ShoppingBasket, BellRing, BookOpen, Bot, Building2, CalendarDays, CalendarRange,
  ChartNoAxesColumn, CircleGauge, CirclePlay, ClipboardCheck, Flame, FlaskConical, Fuel, Gauge, GitCompareArrows, Grid2x2, HeartPulse, ImageDown, History, Landmark, Layers, LayoutGrid, List, Megaphone, MessagesSquare, PackageCheck,
  PenLine, PiggyBank, Banknote, Scale, Sprout, Quote, Receipt, Rocket, ScanSearch, Siren, SlidersHorizontal, Sun, Target, Users, Newspaper, ListFilter, type LucideIcon
} from "lucide-react";

export type NavItem = { href: string; label: string; desc?: string; icon?: LucideIcon };
/** `also` holds the words people use for a tool that its name and its line leave out. */
export type Tool = Required<NavItem> & { also?: string };
/** A job somebody comes to do. `name` is the word on its tile, `title` the same thing said in full. */
export type JobId = "market" | "sectors" | "find" | "read" | "check" | "funds" | "plan" | "learn";
/** `inside` is what its card in Explore names. `tint` is the colour of the group, one of the --t-* tints in globals.css. */
export type NavGroup = { id: JobId; name: string; title: string; inside: string; tint: string; items: Tool[] };

export const PRIMARY: NavItem[] = [
  { href: "/scans", label: "Scans" },
  { href: "/screener", label: "Screener" },
  { href: "/dashboard", label: "Market" },
  { href: "/concalls", label: "Earnings calls" },
  { href: "/watchlist", label: "Watchlist" },
];

/**
 * Every tool once, under the job it helps with. The phone's Explore, the menu on a computer, the
 * footer and the search all read this list, so a new page needs one line here and nothing else.
 * No job has more than nine: that is what fits on a phone once its card is open (scripts/check-explore.mts).
 */
export const MENU: NavGroup[] = [
  { id: "market", name: "Market", title: "See how the market is doing", inside: "Today, mood, who is buying, IPOs", tint: "--t-sky", items: [
    { href: "/dashboard", label: "Market today", desc: "Indices, scans and movers", icon: Sun, also: "nifty sensex gainers losers" },
    { href: "/week", label: "This week", desc: "Five sessions in a few numbers", icon: CalendarRange, also: "weekly" },
    { href: "/market", label: "Market health", desc: "Is the rise shared, or just the index", icon: Activity, also: "breadth advance decline" },
    { href: "/mood", label: "Market mood", desc: "Fear or greed, from 0 to 100", icon: Gauge, also: "sentiment index vix" },
    { href: "/flows", label: "Who is buying", desc: "Foreign funds, Indian funds, everyone else", icon: ArrowLeftRight, also: "fii dii fpi institutions money flow" },
    { href: "/futures", label: "Futures and options", desc: "New buyers, new sellers, in plain words", icon: CandlestickChart, also: "f&o fno derivatives open interest put call" },
    { href: "/world", label: "World markets", desc: "Who is open, up and down, round the clock", icon: Globe, also: "global us asia dow nasdaq hours" },
    { href: "/valuation", label: "Is it expensive?", desc: "Each index against its own past", icon: BadgeIndianRupee, also: "pe ratio cheap overvalued" },
    { href: "/ipos", label: "IPO corner", desc: "Open now, and how the last 100 did", icon: Ticket, also: "new listing subscription allotment upcoming" },
  ] },
  { id: "sectors", name: "Sectors", title: "See which parts are moving", inside: "Map, themes, indices, raw materials", tint: "--t-clay", items: [
    { href: "/map", label: "Market map", desc: "Every stock's move at once", icon: LayoutGrid, also: "heatmap treemap" },
    { href: "/rotation", label: "Sector rotation", desc: "Who leads and who is fading", icon: Grid2x2, also: "rrg leading lagging" },
    { href: "/sectors", label: "Sectors", desc: "Which industries are moving", icon: Layers, also: "industry bank pharma auto it" },
    { href: "/themes", label: "Themes", desc: "Defence, railways, EV, PSU, Tata", icon: Rocket, also: "group adani renewable" },
    { href: "/indices", label: "All indices", desc: "Returns, P/E and what is inside", icon: List, also: "nifty 50 bank midcap smallcap sensex" },
    { href: "/materials", label: "Raw materials", desc: "Oil, gold, cotton, and who they affect", icon: Fuel, also: "commodity crude silver steel" },
    { href: "/volume", label: "Volume and delivery", desc: "Any day of the past year", icon: PackageCheck, also: "delivery percentage traded" },
  ] },
  { id: "find", name: "Find", title: "Find a stock worth a look", inside: "Scans, screener, big investors", tint: "--t-sun", items: [
    { href: "/scans", label: "Scans", desc: "Ready lists, each with its record", icon: ListFilter, also: "breakout golden cross 52 week high" },
    { href: "/screener", label: "Screener", desc: "Set your own rules, or type a question", icon: SlidersHorizontal, also: "filter pe market cap roe ratio" },
    { href: "/shapes", label: "Draw a chart", desc: "Find stocks that look like your line", icon: PenLine, also: "pattern drawing" },
    { href: "/you", label: "Made for you", desc: "Others like the ones you open", icon: Compass, also: "similar ideas suggestions" },
    { href: "/investors", label: "Big investors", desc: "Who owns what, and what they bought", icon: Users, also: "superstar holdings shareholding owners portfolio" },
    { href: "/hot-stocks", label: "Movers", desc: "Biggest moves and one-year levels", icon: Flame, also: "gainers losers 52 week high low" },
    { href: "/anomalies", label: "Unusual activity", desc: "Sharp moves and block deals", icon: Siren, also: "block bulk deal spike" },
    { href: "/trending", label: "Talked about", desc: "Stocks in Reddit and the news", icon: Building2, also: "social buzz popular" },
    { href: "/tools/rsi", label: "RSI scanner", desc: "Overbought and oversold", icon: CircleGauge, also: "technical momentum indicator" },
  ] },
  { id: "read", name: "Read", title: "Read up on a company", inside: "Stories, results, calls, news", tint: "--t-sea", items: [
    { href: "/watch", label: "Company stories", desc: "Twelve a day, under a minute each", icon: CirclePlay, also: "video voice listen play" },
    { href: "/results", label: "Quarterly results", desc: "Who grew and who shrank", icon: ChartNoAxesColumn, also: "quarter earnings profit sales" },
    { href: "/calendar", label: "Coming up", desc: "Which company reports on which day", icon: CalendarDays, also: "result date dividend ex-date board meeting" },
    { href: "/concalls", label: "Earnings calls", desc: "Every latest call in three lines", icon: MessagesSquare, also: "concall transcript conference" },
    { href: "/guidance", label: "Management guidance", desc: "Whose management sounds upbeat", icon: Quote, also: "outlook forecast concall" },
    { href: "/announcements", label: "Announcements", desc: "Company filings that matter", icon: Megaphone, also: "filing order exchange" },
    { href: "/news", label: "News", desc: "Headlines, sorted by company", icon: Newspaper, also: "headlines" },
    { href: "/warnings", label: "Shares NSE is watching", desc: "Extra watch, insolvency, pledged shares", icon: ShieldAlert, also: "asm gsm surveillance risk" },
    { href: "/stocks", label: "All stocks A to Z", desc: "Every company covered here", icon: List, also: "list directory" },
  ] },
  { id: "check", name: "Check", title: "Check before you decide", inside: "Compare, portfolio, alerts", tint: "--t-plum", items: [
    { href: "/compare", label: "Compare stocks", desc: "Two to eight companies side by side", icon: GitCompareArrows, also: "versus vs peers" },
    { href: "/scans/match", label: "Scan Match", desc: "Every scan a stock passes", icon: ScanSearch, also: "which lists" },
    { href: "/tools/stock-check", label: "Stock check", desc: "Scores for one stock", icon: FlaskConical, also: "score rating" },
    { href: "/tools/priced-in", label: "What the price expects", desc: "How much growth a share price assumes", icon: Target, also: "fair value dcf valuation" },
    { href: "/tools/returns", label: "Returns time machine", desc: "What an investment would be worth now", icon: History, also: "cagr past if invested" },
    { href: "/tools/basket", label: "Build a basket", desc: "Your own index, against the Nifty", icon: ShoppingBasket, also: "backtest index" },
    { href: "/tools/doctor", label: "Portfolio Doctor", desc: "Check your holdings for risks", icon: HeartPulse, also: "holdings diversification" },
    { href: "/tools/portfolio", label: "Your portfolio", desc: "Your real return, from your broker's file", icon: ClipboardCheck, also: "xirr zerodha groww upload holdings" },
    { href: "/alerts", label: "Alerts", desc: "Email when a price is reached", icon: BellRing, also: "notify reminder target" },
  ] },
  { id: "funds", name: "Funds", title: "Look into a mutual fund", inside: "Find, compare, cost, ETFs", tint: "--t-sea", items: [
    { href: "/funds", label: "Mutual funds", desc: "Every scheme, its returns and its cost", icon: PiggyBank, also: "mf nav sip scheme" },
    { href: "/funds/find", label: "Find a fund", desc: "By kind, cost, size and return", icon: ScanSearch, also: "mf screener elss large small cap" },
    { href: "/funds/compare", label: "Compare funds", desc: "Up to four side by side", icon: GitCompareArrows, also: "mf versus vs" },
    { href: "/etfs", label: "ETFs", desc: "Which are easy to sell", icon: Landmark, also: "gold exchange traded index" },
  ] },
  { id: "plan", name: "Plan", title: "Plan your own money", inside: "SIP, loans, tax, retirement", tint: "--t-sun", items: [
    { href: "/calculators", label: "Calculators", desc: "SIP, loans, tax, savings, retirement", icon: Calculator, also: "ppf fd rd nps hra gratuity epf swp" },
    { href: "/tools/sip-calculator", label: "SIP calculator", desc: "Step-up and lumpsum", icon: Sprout, also: "monthly investment mutual fund" },
    { href: "/calculators/emi", label: "Loan EMI", desc: "Home, car, personal, education", icon: Banknote, also: "loan interest" },
    { href: "/calculators/income-tax", label: "Income tax", desc: "The old regime against the new", icon: Scale, also: "slab salary itr" },
    { href: "/tools/capital-gains-tax-calculator", label: "Capital gains tax", desc: "Tax on shares and funds you sold", icon: Receipt, also: "ltcg stcg" },
  ] },
  { id: "learn", name: "Learn", title: "Learn a little, play a little", inside: "Daily cards, games, guides", tint: "--t-plum", items: [
    { href: "/today", label: "Today's cards", desc: "Eight quick guesses, picked for you", icon: GalleryVerticalEnd, also: "quiz daily game" },
    { href: "/play", label: "Guess the company", desc: "One a day, six clues", icon: Puzzle, also: "quiz game" },
    { href: "/dots", label: "Connect the dots", desc: "How any two companies are linked", icon: Waypoints, also: "connection group owners" },
    { href: "/learn", label: "Learn", desc: "Plain-language guides", icon: BookOpen, also: "guide education basics course" },
    { href: "/2026", label: "2026 in one minute", desc: "The market's year, told by a hundred dots", icon: CalendarRange, also: "year film recap" },
    { href: "/pictures", label: "Pictures to post", desc: "Today's market, for your group or site", icon: ImageDown, also: "share image whatsapp" },
    { href: "/connect", label: "Use it in ChatGPT or Claude", desc: "Connect your AI assistant", icon: Bot, also: "ai mcp assistant" },
  ] },
];

const ALL = [...PRIMARY, ...MENU.flatMap((g) => g.items)];
/** Pages that sit under another one's tab in the top bar. */
const UNDER: Record<string, string> = Object.fromEntries(["/market", "/week", "/mood", "/flows", "/futures", "/ipos", "/world", "/rotation", "/valuation", "/volume", "/map", "/indices", "/sectors", "/etfs"].map((h) => [h, "/dashboard"]));

/** The most specific match wins, so /scans/match does not also light up /scans. */
export function activeHref(pathname: string): string | null {
  const hits = ALL.filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return hits.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
/** The top-bar entry to mark for a page, which may be the one it belongs under. */
export const activeTop = (active: string | null) => (active ? UNDER[active] ?? active : null);
/** The job a page belongs to. A page under another one's address counts with it: a company with "Read", a fund with "Funds". */
export function jobOf(pathname: string): NavGroup | null {
  if (pathname.startsWith("/stock/")) return MENU.find((g) => g.id === "read")!;
  const at = activeHref(pathname);
  return MENU.find((g) => g.items.some((i) => i.href === at)) ?? null;
}

/** Explore's own search. Every word typed has to be in a tool's name, its line, its job or the words people use for it; names come first. */
export function findTools(typed: string): { tool: Tool; job: NavGroup }[] {
  const words = typed.toLowerCase().split(/[^a-z0-9&]+/).filter(Boolean);
  if (!words.length) return [];
  const starts = (text: string, w: string) => text.toLowerCase().split(/[^a-z0-9&]+/).some((x) => x.startsWith(w));
  const score = (i: Tool, g: NavGroup) => Math.min(...words.map((w) => (starts(i.label, w) ? 4 : starts(i.also ?? "", w) ? 3 : starts(i.desc, w) ? 2 : starts(g.name, w) ? 1 : 0)));
  return MENU.flatMap((job) => job.items.map((tool) => ({ tool, job, s: score(tool, job) }))).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map(({ tool, job }) => ({ tool, job }));
}
