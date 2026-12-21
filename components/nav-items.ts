export type NavItem = { href: string; label: string; desc?: string };

export const PRIMARY: NavItem[] = [
  { href: "/scans", label: "Scans" },
  { href: "/screener", label: "Screener" },
  { href: "/map", label: "Map" },
  { href: "/watchlist", label: "Watchlist" },
  { href: "/news", label: "News" },
];

export const DISCOVER: NavItem[] = [
  { href: "/dashboard", label: "Market today", desc: "Indices, scans and movers" },
  { href: "/week", label: "This week", desc: "Five sessions in a few numbers" },
  { href: "/market", label: "Market health", desc: "Is the rise shared, or just the index" },
  { href: "/themes", label: "Themes", desc: "Defence, railways, EV, PSU, Tata" },
  { href: "/sectors", label: "Sectors", desc: "Which industries are moving" },
  { href: "/results", label: "Quarterly results", desc: "Who grew and who shrank" },
  { href: "/announcements", label: "Announcements", desc: "Company filings that matter" },
  { href: "/concalls", label: "Earnings calls", desc: "Every latest call in three lines" },
  { href: "/guidance", label: "Management guidance", desc: "Whose management sounds upbeat" },
  { href: "/calendar", label: "Coming up", desc: "Result dates and IPOs" },
  { href: "/hot-stocks", label: "Movers", desc: "Biggest moves and one-year levels" },
  { href: "/anomalies", label: "Unusual activity", desc: "Sharp moves and block deals" },
  { href: "/trending", label: "Talked about", desc: "Stocks in Reddit and the news" },
  { href: "/learn", label: "Learn", desc: "Plain-language guides" },
];

export const TOOLS: NavItem[] = [
  { href: "/scans/match", label: "Scan Match", desc: "Every scan a stock passes" },
  { href: "/tools/returns", label: "Returns time machine", desc: "What an investment would be worth now" },
  { href: "/tools/priced-in", label: "What the price expects", desc: "How much growth a share price assumes" },
  { href: "/compare", label: "Compare stocks", desc: "Two companies side by side" },
  { href: "/tools/doctor", label: "Portfolio Doctor", desc: "Check your holdings for risks" },
  { href: "/tools/portfolio", label: "Portfolio analyzer", desc: "Profit, loss and concentration" },
  { href: "/tools/stock-check", label: "Stock check", desc: "Scores for one stock" },
  { href: "/tools/rsi", label: "RSI scanner", desc: "Overbought and oversold" },
  { href: "/alerts", label: "Alerts", desc: "Email when a price is reached" },
  { href: "/connect", label: "Use it in ChatGPT or Claude", desc: "Connect your AI assistant" },
  { href: "/tools/sip-calculator", label: "SIP calculator", desc: "Step-up and lumpsum" },
  { href: "/tools/capital-gains-tax-calculator", label: "Capital gains tax", desc: "Tax on selling shares" },
];

const ALL = [...PRIMARY, ...DISCOVER, ...TOOLS];

/** The most specific match wins, so /scans/match does not also light up /scans. */
export function activeHref(pathname: string): string | null {
  const hits = ALL.filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return hits.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}
