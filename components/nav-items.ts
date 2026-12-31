import {
  Ticket, GalleryVerticalEnd, Calculator, Compass, Waypoints, Activity, ArrowLeftRight, BadgeIndianRupee, CandlestickChart, Globe, Puzzle, ShieldAlert, ShoppingBasket, BellRing, BookOpen, Bot, Building2, CalendarDays, CalendarRange, ChartNoAxesColumn, CircleGauge, CirclePlay, ClipboardCheck, Flame, FlaskConical, Fuel, Gauge,
  GitCompareArrows, Grid2x2, HeartPulse, ImageDown, History, Landmark, Layers, LayoutGrid, List, Megaphone, MessagesSquare, PackageCheck, PenLine, PiggyBank, Banknote, Scale, Sprout, Quote, Receipt, Rocket, ScanSearch, Siren, SlidersHorizontal, Sun, Target, Users, Newspaper, ListFilter, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; desc?: string; icon?: LucideIcon };
/** A job somebody comes to do. `name` is the word on its tile, `title` the same thing said in full. */
export type JobId = "market" | "sectors" | "find" | "read" | "check" | "funds" | "plan" | "learn";
/** `tint` is the colour of the group's icon tiles, one of the --t-* tints in globals.css. */
export type NavGroup = { id: JobId; name: string; title: string; tint: string; icon: LucideIcon; items: Required<NavItem>[] };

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
 * No job has more than nine: that is what fits above the thumb (scripts/check-explore.mts).
 */
export const MENU: NavGroup[] = [
  { id: "market", name: "Market", title: "See how the market is doing", tint: "--t-sky", icon: Activity, items: [
    { href: "/dashboard", label: "Market today", desc: "Indices, scans and movers", icon: Sun },
    { href: "/week", label: "This week", desc: "Five sessions in a few numbers", icon: CalendarRange },
    { href: "/market", label: "Market health", desc: "Is the rise shared, or just the index", icon: Activity },
    { href: "/mood", label: "Market mood", desc: "Fear or greed, from 0 to 100", icon: Gauge },
    { href: "/flows", label: "Who is buying", desc: "Foreign funds, Indian funds, everyone else", icon: ArrowLeftRight },
    { href: "/futures", label: "Futures and options", desc: "New buyers, new sellers, in plain words", icon: CandlestickChart },
    { href: "/world", label: "World markets", desc: "Who is open, up and down, round the clock", icon: Globe },
    { href: "/valuation", label: "Is it expensive?", desc: "Each index against its own past", icon: BadgeIndianRupee },
    { href: "/ipos", label: "IPO corner", desc: "Open now, and how the last 100 did", icon: Ticket },
  ] },
  { id: "sectors", name: "Sectors", title: "See which parts are moving", tint: "--t-clay", icon: LayoutGrid, items: [
    { href: "/map", label: "Market map", desc: "Every stock's move at once", icon: LayoutGrid },
    { href: "/rotation", label: "Sector rotation", desc: "Who leads and who is fading", icon: Grid2x2 },
    { href: "/sectors", label: "Sectors", desc: "Which industries are moving", icon: Layers },
    { href: "/themes", label: "Themes", desc: "Defence, railways, EV, PSU, Tata", icon: Rocket },
    { href: "/indices", label: "All indices", desc: "Returns, P/E and what is inside", icon: List },
    { href: "/materials", label: "Raw materials", desc: "Oil, gold, cotton, and who they affect", icon: Fuel },
    { href: "/volume", label: "Volume and delivery", desc: "Any day of the past year", icon: PackageCheck },
  ] },
  { id: "find", name: "Find", title: "Find a stock worth a look", tint: "--t-sun", icon: ScanSearch, items: [
    { href: "/scans", label: "Scans", desc: "Ready lists, each with its record", icon: ListFilter },
    { href: "/screener", label: "Screener", desc: "Set your own rules, or type a question", icon: SlidersHorizontal },
    { href: "/shapes", label: "Draw a chart", desc: "Find stocks that look like your line", icon: PenLine },
    { href: "/you", label: "Made for you", desc: "Others like the ones you open", icon: Compass },
    { href: "/investors", label: "Big investors", desc: "Who owns what, and what they bought", icon: Users },
    { href: "/hot-stocks", label: "Movers", desc: "Biggest moves and one-year levels", icon: Flame },
    { href: "/anomalies", label: "Unusual activity", desc: "Sharp moves and block deals", icon: Siren },
    { href: "/trending", label: "Talked about", desc: "Stocks in Reddit and the news", icon: Building2 },
    { href: "/tools/rsi", label: "RSI scanner", desc: "Overbought and oversold", icon: CircleGauge },
  ] },
  { id: "read", name: "Read", title: "Read up on a company", tint: "--t-sea", icon: BookOpen, items: [
    { href: "/watch", label: "Company stories", desc: "Twelve a day, under a minute each", icon: CirclePlay },
    { href: "/results", label: "Quarterly results", desc: "Who grew and who shrank", icon: ChartNoAxesColumn },
    { href: "/calendar", label: "Coming up", desc: "Which company reports on which day", icon: CalendarDays },
    { href: "/concalls", label: "Earnings calls", desc: "Every latest call in three lines", icon: MessagesSquare },
    { href: "/guidance", label: "Management guidance", desc: "Whose management sounds upbeat", icon: Quote },
    { href: "/announcements", label: "Announcements", desc: "Company filings that matter", icon: Megaphone },
    { href: "/news", label: "News", desc: "Headlines, sorted by company", icon: Newspaper },
    { href: "/warnings", label: "Shares NSE is watching", desc: "Extra watch, insolvency, pledged shares", icon: ShieldAlert },
    { href: "/stocks", label: "All stocks A to Z", desc: "Every company covered here", icon: List },
  ] },
  { id: "check", name: "Check", title: "Check before you decide", tint: "--t-plum", icon: Scale, items: [
    { href: "/compare", label: "Compare stocks", desc: "Two to eight companies side by side", icon: GitCompareArrows },
    { href: "/scans/match", label: "Scan Match", desc: "Every scan a stock passes", icon: ScanSearch },
    { href: "/tools/stock-check", label: "Stock check", desc: "Scores for one stock", icon: FlaskConical },
    { href: "/tools/priced-in", label: "What the price expects", desc: "How much growth a share price assumes", icon: Target },
    { href: "/tools/returns", label: "Returns time machine", desc: "What an investment would be worth now", icon: History },
    { href: "/tools/basket", label: "Build a basket", desc: "Your own index, against the Nifty", icon: ShoppingBasket },
    { href: "/tools/doctor", label: "Portfolio Doctor", desc: "Check your holdings for risks", icon: HeartPulse },
    { href: "/tools/portfolio", label: "Your portfolio", desc: "Your real return, from your broker's file", icon: ClipboardCheck },
    { href: "/alerts", label: "Alerts", desc: "Email when a price is reached", icon: BellRing },
  ] },
  { id: "funds", name: "Funds", title: "Look into a mutual fund", tint: "--t-sea", icon: PiggyBank, items: [
    { href: "/funds", label: "Mutual funds", desc: "Every scheme, its returns and its cost", icon: PiggyBank },
    { href: "/funds/find", label: "Find a fund", desc: "By kind, cost, size and return", icon: ScanSearch },
    { href: "/funds/compare", label: "Compare funds", desc: "Up to four side by side", icon: GitCompareArrows },
    { href: "/etfs", label: "ETFs", desc: "Which are easy to sell", icon: Landmark },
  ] },
  { id: "plan", name: "Plan", title: "Plan your own money", tint: "--t-sun", icon: Calculator, items: [
    { href: "/calculators", label: "Calculators", desc: "SIP, loans, tax, savings, retirement", icon: Calculator },
    { href: "/tools/sip-calculator", label: "SIP calculator", desc: "Step-up and lumpsum", icon: Sprout },
    { href: "/calculators/emi", label: "Loan EMI", desc: "Home, car, personal, education", icon: Banknote },
    { href: "/calculators/income-tax", label: "Income tax", desc: "The old regime against the new", icon: Scale },
    { href: "/tools/capital-gains-tax-calculator", label: "Capital gains tax", desc: "Tax on shares and funds you sold", icon: Receipt },
  ] },
  { id: "learn", name: "Learn", title: "Learn a little, play a little", tint: "--t-plum", icon: Puzzle, items: [
    { href: "/today", label: "Today's cards", desc: "Eight quick guesses, picked for you", icon: GalleryVerticalEnd },
    { href: "/play", label: "Guess the company", desc: "One a day, six clues", icon: Puzzle },
    { href: "/dots", label: "Connect the dots", desc: "How any two companies are linked", icon: Waypoints },
    { href: "/learn", label: "Learn", desc: "Plain-language guides", icon: BookOpen },
    { href: "/2026", label: "2026 in one minute", desc: "The market's year, told by a hundred dots", icon: CalendarRange },
    { href: "/pictures", label: "Pictures to post", desc: "Today's market, for your group or site", icon: ImageDown },
    { href: "/connect", label: "Use it in ChatGPT or Claude", desc: "Connect your AI assistant", icon: Bot },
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
