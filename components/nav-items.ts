import {
  GalleryVerticalEnd, Calculator, Compass, Waypoints, Activity, ArrowLeftRight, BadgeIndianRupee, CandlestickChart, Globe, Puzzle, ShieldAlert, ShoppingBasket, BellRing, BookOpen, Bot, Building2, CalendarDays, CalendarRange, ChartNoAxesColumn, CircleGauge, CirclePlay, ClipboardCheck, Flame, FlaskConical, Fuel, Gauge,
  GitCompareArrows, Grid2x2, HeartPulse, ImageDown, History, Landmark, Layers, LayoutGrid, List, Megaphone, MessagesSquare, PackageCheck, PenLine, PiggyBank, Banknote, Scale, Sprout, Quote, Receipt, Rocket, ScanSearch, Siren, Sun, Target, Users, type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; desc?: string; icon?: LucideIcon };
/** `tint` is the colour of the group's icon tiles, one of the --t-* tints in globals.css. */
export type NavGroup = { title: string; tint: string; items: NavItem[] };

export const PRIMARY: NavItem[] = [
  { href: "/scans", label: "Scans" },
  { href: "/screener", label: "Screener" },
  { href: "/market", label: "Market" },
  { href: "/concalls", label: "Earnings calls" },
  { href: "/watchlist", label: "Watchlist" },
];

export const MENU: NavGroup[] = [
  { title: "The market", tint: "--t-sky", items: [
    { href: "/dashboard", label: "Market today", desc: "Indices, scans and movers", icon: Sun },
    { href: "/week", label: "This week", desc: "Five sessions in a few numbers", icon: CalendarRange },
    { href: "/market", label: "Market health", desc: "Is the rise shared, or just the index", icon: Activity },
    { href: "/mood", label: "Market mood", desc: "Fear or greed, from 0 to 100", icon: Gauge },
    { href: "/flows", label: "Who is buying", desc: "Foreign funds, Indian funds, everyone else", icon: ArrowLeftRight },
    { href: "/futures", label: "Futures and options", desc: "New buyers, new sellers, in plain words", icon: CandlestickChart },
    { href: "/world", label: "World markets", desc: "Who is open, up and down, round the clock", icon: Globe },
    { href: "/rotation", label: "Sector rotation", desc: "Who leads and who is fading", icon: Grid2x2 },
    { href: "/valuation", label: "Is it expensive?", desc: "Each index against its own past", icon: BadgeIndianRupee },
    { href: "/volume", label: "Volume and delivery", desc: "Any day of the past year", icon: PackageCheck },
    { href: "/map", label: "Market map", desc: "Every stock's move at once", icon: LayoutGrid },
    { href: "/indices", label: "All indices", desc: "Returns, P/E and what is inside", icon: List },
    { href: "/sectors", label: "Sectors", desc: "Which industries are moving", icon: Layers },
    { href: "/themes", label: "Themes", desc: "Defence, railways, EV, PSU, Tata", icon: Rocket },
    { href: "/etfs", label: "ETFs", desc: "Which are easy to sell", icon: Landmark },
  ] },
  { title: "Companies", tint: "--t-sea", items: [
    { href: "/watch", label: "Company stories", desc: "Twelve a day, under a minute each", icon: CirclePlay },
    { href: "/today", label: "Today's cards", desc: "Eight quick guesses, picked for you", icon: GalleryVerticalEnd },
    { href: "/you", label: "Made for you", desc: "Others like the ones you open", icon: Compass },
    { href: "/dots", label: "Connect the dots", desc: "How any two companies are linked", icon: Waypoints },
    { href: "/play", label: "Guess the company", desc: "One a day, six clues", icon: Puzzle },
    { href: "/2026", label: "2026 in one minute", desc: "The market's year, told by a hundred dots", icon: CalendarRange },
    { href: "/results", label: "Quarterly results", desc: "Who grew and who shrank", icon: ChartNoAxesColumn },
    { href: "/concalls", label: "Earnings calls", desc: "Every latest call in three lines", icon: MessagesSquare },
    { href: "/guidance", label: "Management guidance", desc: "Whose management sounds upbeat", icon: Quote },
    { href: "/announcements", label: "Announcements", desc: "Company filings that matter", icon: Megaphone },
    { href: "/warnings", label: "Shares NSE is watching", desc: "Extra watch, insolvency, pledged shares", icon: ShieldAlert },
    { href: "/investors", label: "Big investors", desc: "Who owns what, and what they bought", icon: Users },
    { href: "/materials", label: "Raw materials", desc: "Oil, gold, cotton, and who they affect", icon: Fuel },
    { href: "/calendar", label: "Coming up", desc: "Result dates and IPOs", icon: CalendarDays },
    { href: "/hot-stocks", label: "Movers", desc: "Biggest moves and one-year levels", icon: Flame },
    { href: "/anomalies", label: "Unusual activity", desc: "Sharp moves and block deals", icon: Siren },
    { href: "/trending", label: "Talked about", desc: "Stocks in Reddit and the news", icon: Building2 },
    { href: "/news", label: "News", desc: "Headlines, sorted by company", icon: BookOpen },
  ] },
  { title: "Funds and planning", tint: "--t-sun", items: [
    { href: "/funds", label: "Mutual funds", desc: "Every scheme, its returns and its cost", icon: PiggyBank },
    { href: "/funds/find", label: "Find a fund", desc: "By kind, cost, size and return", icon: ScanSearch },
    { href: "/funds/compare", label: "Compare funds", desc: "Up to four side by side", icon: GitCompareArrows },
    { href: "/calculators", label: "Calculators", desc: "SIP, loans, tax, savings, retirement", icon: Calculator },
    { href: "/tools/sip-calculator", label: "SIP calculator", desc: "Step-up and lumpsum", icon: Sprout },
    { href: "/calculators/emi", label: "Loan EMI", desc: "Home, car, personal, education", icon: Banknote },
    { href: "/calculators/income-tax", label: "Income tax", desc: "The old regime against the new", icon: Scale },
    { href: "/tools/capital-gains-tax-calculator", label: "Capital gains tax", desc: "Tax on shares and funds you sold", icon: Receipt },
  ] },
  { title: "Tools", tint: "--t-plum", items: [
    { href: "/shapes", label: "Draw a chart", desc: "Find stocks that look like your line", icon: PenLine },
    { href: "/scans/match", label: "Scan Match", desc: "Every scan a stock passes", icon: ScanSearch },
    { href: "/compare", label: "Compare stocks", desc: "Two to eight companies side by side", icon: GitCompareArrows },
    { href: "/tools/basket", label: "Build a basket", desc: "Your own index, against the Nifty", icon: ShoppingBasket },
    { href: "/tools/returns", label: "Returns time machine", desc: "What an investment would be worth now", icon: History },
    { href: "/tools/priced-in", label: "What the price expects", desc: "How much growth a share price assumes", icon: Target },
    { href: "/tools/doctor", label: "Portfolio Doctor", desc: "Check your holdings for risks", icon: HeartPulse },
    { href: "/tools/portfolio", label: "Your portfolio", desc: "Your real return, from your broker's file", icon: ClipboardCheck },
    { href: "/tools/stock-check", label: "Stock check", desc: "Scores for one stock", icon: FlaskConical },
    { href: "/tools/rsi", label: "RSI scanner", desc: "Overbought and oversold", icon: CircleGauge },
    { href: "/alerts", label: "Alerts", desc: "Email when a price is reached", icon: BellRing },
    { href: "/pictures", label: "Pictures to post", desc: "Today's market, for your group or site", icon: ImageDown },
    { href: "/connect", label: "Use it in ChatGPT or Claude", desc: "Connect your AI assistant", icon: Bot },
    { href: "/learn", label: "Learn", desc: "Plain-language guides", icon: BookOpen },
  ] },
];

const ALL = [...PRIMARY, ...MENU.flatMap((g) => g.items)];
/** Pages that sit under another one's tab in the top bar. */
const UNDER: Record<string, string> = Object.fromEntries(["/mood", "/flows", "/futures", "/world", "/rotation", "/valuation", "/volume", "/map", "/indices", "/sectors", "/etfs"].map((h) => [h, "/market"]));

/** The most specific match wins, so /scans/match does not also light up /scans. */
export function activeHref(pathname: string): string | null {
  const hits = ALL.filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return hits.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
/** The top-bar entry to mark for a page, which may be the one it belongs under. */
export const activeTop = (active: string | null) => (active ? UNDER[active] ?? active : null);
