import { Activity, BellRing, Building2, ChartNoAxesColumn, Fuel, Gauge, GitCompareArrows, Grid2x2, HeartPulse, History, LayoutGrid, ListFilter, MessagesSquare, PackageCheck, PenLine, Rocket, SlidersHorizontal, Star, Users, type LucideIcon } from "lucide-react";
import type { FeatureId } from "@/lib/journeys";

/** The icon and tint each tool wears on the desk and in the daily row. */
export const LOOKS: Record<FeatureId, { icon: LucideIcon; tint: string; name: string; /** For the bar at the bottom of a phone. */ short?: string }> = {
  scans: { icon: ListFilter, tint: "--t-clay", name: "Scans" },
  screener: { icon: SlidersHorizontal, tint: "--t-sky", name: "Screener" },
  map: { icon: LayoutGrid, tint: "--t-sea", name: "Market map", short: "Map" },
  stock: { icon: Building2, tint: "--t-sky", name: "Stocks" },
  compare: { icon: GitCompareArrows, tint: "--t-plum", name: "Compare" },
  concalls: { icon: MessagesSquare, tint: "--t-sea", name: "Earnings calls", short: "Calls" },
  results: { icon: ChartNoAxesColumn, tint: "--t-sun", name: "Results" },
  market: { icon: Activity, tint: "--t-sky", name: "Market health", short: "Market" },
  mood: { icon: Gauge, tint: "--t-sun", name: "Market mood", short: "Mood" },
  rotation: { icon: Grid2x2, tint: "--t-sky", name: "Sector rotation", short: "Sectors" },
  volume: { icon: PackageCheck, tint: "--t-clay", name: "Volume" },
  shapes: { icon: PenLine, tint: "--t-plum", name: "Draw a chart", short: "Draw" },
  themes: { icon: Rocket, tint: "--t-sun", name: "Themes" },
  investors: { icon: Users, tint: "--t-sea", name: "Big investors", short: "Investors" },
  materials: { icon: Fuel, tint: "--t-clay", name: "Raw materials", short: "Materials" },
  doctor: { icon: HeartPulse, tint: "--t-sea", name: "Portfolio Doctor", short: "Doctor" },
  returns: { icon: History, tint: "--t-plum", name: "Time machine", short: "Returns" },
  watchlist: { icon: Star, tint: "--t-sun", name: "Watchlist" },
  alerts: { icon: BellRing, tint: "--t-clay", name: "Alerts" },
};
