import {
  Activity, BadgeIndianRupee, BellRing, BookOpen, Bot, Building2, CalendarDays, CalendarRange, ChartNoAxesColumn, CircleGauge, ClipboardCheck, Flame, FlaskConical, Fuel, Gauge,
  GitCompareArrows, Grid2x2, HeartPulse, History, Landmark, Layers, LayoutGrid, List, Megaphone, MessagesSquare, PackageCheck, PenLine, PiggyBank, Quote, Receipt, Rocket, ScanSearch, Siren, Sun, Target, Users, type LucideIcon,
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
    { href: "/results", label: "Quarterly results", desc: "Who grew and who shrank", icon: ChartNoAxesColumn },
    { href: "/concalls", label: "Earnings calls", desc: "Every latest call in three lines", icon: MessagesSquare },
    { href: "/guidance", label: "Management guidance", desc: "Whose management sounds upbeat", icon: Quote },
    { href: "/announcements", label: "Announcements", desc: "Company filings that matter", icon: Megaphone },
    { href: "/investors", label: "Big investors", desc: "Who owns what, and what they bought", icon: Users },
    { href: "/materials", label: "Raw materials", desc: "Oil, gold, cotton, and who they affect", icon: Fuel },
    { href: "/calendar", label: "Coming up", desc: "Result dates and IPOs", icon: CalendarDays },
    { href: "/hot-stocks", label: "Movers", desc: "Biggest moves and one-year levels", icon: Flame },
    { href: "/anomalies", label: "Unusual activity", desc: "Sharp moves and block deals", icon: Siren },
    { href: "/trending", label: "Talked about", desc: "Stocks in Reddit and the news", icon: Building2 },
    { href: "/news", label: "News", desc: "Headlines, sorted by company", icon: BookOpen },
  ] },
  { title: "Tools", tint: "--t-plum", items: [
    { href: "/shapes", label: "Draw a chart", desc: "Find stocks that look like your line", icon: PenLine },
    { href: "/scans/match", label: "Scan Match", desc: "Every scan a stock passes", icon: ScanSearch },
    { href: "/compare", label: "Compare stocks", desc: "Two to eight companies side by side", icon: GitCompareArrows },
    { href: "/tools/returns", label: "Returns time machine", desc: "What an investment would be worth now", icon: History },
    { href: "/tools/priced-in", label: "What the price expects", desc: "How much growth a share price assumes", icon: Target },
    { href: "/tools/doctor", label: "Portfolio Doctor", desc: "Check your holdings for risks", icon: HeartPulse },
    { href: "/tools/portfolio", label: "Portfolio analyzer", desc: "Profit, loss and concentration", icon: ClipboardCheck },
    { href: "/tools/stock-check", label: "Stock check", desc: "Scores for one stock", icon: FlaskConical },
    { href: "/tools/rsi", label: "RSI scanner", desc: "Overbought and oversold", icon: CircleGauge },
    { href: "/alerts", label: "Alerts", desc: "Email when a price is reached", icon: BellRing },
    { href: "/connect", label: "Use it in ChatGPT or Claude", desc: "Connect your AI assistant", icon: Bot },
    { href: "/tools/sip-calculator", label: "SIP calculator", desc: "Step-up and lumpsum", icon: PiggyBank },
    { href: "/tools/capital-gains-tax-calculator", label: "Capital gains tax", desc: "Tax on selling shares", icon: Receipt },
    { href: "/learn", label: "Learn", desc: "Plain-language guides", icon: BookOpen },
  ] },
];

const ALL = [...PRIMARY, ...MENU.flatMap((g) => g.items)];
/** Pages that sit under another one's tab in the top bar. */
const UNDER: Record<string, string> = Object.fromEntries(["/mood", "/rotation", "/valuation", "/volume", "/map", "/indices", "/sectors", "/etfs"].map((h) => [h, "/market"]));

/** The most specific match wins, so /scans/match does not also light up /scans. */
export function activeHref(pathname: string): string | null {
  const hits = ALL.filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return hits.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
/** The top-bar entry to mark for a page, which may be the one it belongs under. */
export const activeTop = (active: string | null) => (active ? UNDER[active] ?? active : null);
