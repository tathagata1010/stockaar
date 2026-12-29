"use client";

import { BellRing, Building2, CirclePlay, History, ListChecks, Newspaper, Target, UsersRound, Waypoints, type LucideIcon } from "lucide-react";
import { readRecent, type Recent } from "@/components/stock/SinceLastVisit";
import { SYMBOL_META_BY_SYMBOL } from "@/lib/nse-symbols";

type Take = { label: string; desc: string; icon: LucideIcon; tint: string; /** The page this opens, where it is not offered again. */ at: string; href: (s: string) => string };
const PAGE = "Its page";
/** The tools that take one company with them. */
const TAKE: Take[] = [
  { label: PAGE, desc: "Price, figures and what management said", icon: Building2, tint: "--t-sky", at: "/stock/", href: (s) => `/stock/${s}` },
  { label: "Its story", desc: "What stands out, in under a minute", icon: CirclePlay, tint: "--t-plum", at: "/watch", href: (s) => `/watch?s=${s}` },
  { label: "Beside its peers", desc: "Against others in the same business", icon: UsersRound, tint: "--t-sea", at: "", href: (s) => `/stock/${s}#peers` },
  { label: "What the price expects", desc: "How much growth is already paid for", icon: Target, tint: "--t-clay", at: "/tools/priced-in", href: (s) => `/tools/priced-in?symbol=${s}` },
  { label: "If you had invested", desc: "What it would be worth now", icon: History, tint: "--t-plum", at: "/tools/returns", href: (s) => `/tools/returns?s=${s}` },
  { label: "Lists it is on", desc: "Every scan it passes today", icon: ListChecks, tint: "--t-sun", at: "/scans/match", href: (s) => `/scans/match?symbol=${s}` },
  { label: "In the news", desc: "Headlines about this company", icon: Newspaper, tint: "--t-sky", at: "/news", href: (s) => `/news?stock=${s}` },
  { label: "What it is tied to", desc: "Owners, groups and themes it shares", icon: Waypoints, tint: "--t-sea", at: "/dots", href: (s) => `/dots?s=${s}` },
  { label: "Set an alert", desc: "An email when it reaches your price", icon: BellRing, tint: "--t-clay", at: "/alerts", href: (s) => `/alerts?symbol=${s}` },
];

/** What can be done with a company from this page, leaving out where somebody already is. */
export function takesFor(symbol: string, path: string) {
  const s = encodeURIComponent(symbol);
  return TAKE.filter((t) => (t.label === PAGE ? path !== `/stock/${symbol}` && path !== `/stock/${s}` : !t.at || !path.startsWith(t.at))).map(({ href, ...t }) => ({ ...t, href: href(s) }));
}

/** The companies in hand, first the one this page is about: its own, the one in the address, then those looked at last. Reads the browser. */
export function inHand(path: string, company?: Recent | null): Recent[] {
  const q = new URLSearchParams(window.location.search), named = path.startsWith("/stock/") ? decodeURIComponent(path.slice(7).split("/")[0]) : q.get("symbol") ?? q.get("s") ?? q.get("stock") ?? "";
  const asked = named.split(",")[0].toUpperCase(), seen = readRecent(), meta = SYMBOL_META_BY_SYMBOL[asked];
  const first = company ?? seen.find((r) => r.symbol === asked) ?? (meta && { symbol: meta.symbol, name: meta.name });
  return [...(first ? [first] : []), ...seen.filter((r) => r.symbol !== first?.symbol)].slice(0, 5);
}
