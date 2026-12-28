// A small drawing of what each scan looks for, so a card can be recognised before it is read.
// Price scans are drawn as the shape itself; scans of company figures get an icon.
import {
  ArrowLeftRight, BadgePercent, Banknote, Castle, ChartColumnIncreasing, CircleHelp, Coffee, Coins, Droplets, FileSearch, Gem, HandCoins, HeartPulse, Percent, PiggyBank, Rocket, Scale, ShieldCheck, Sparkles, Sprout, Tag, Target,
  ThumbsUp, TrendingDown, TrendingUp, TriangleAlert, Umbrella, UserMinus, UserPlus, Wallet, Wand2, Weight, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const W = 88, H = 48, E = 5;
type Art =
  | { line: number[]; second?: number[]; level?: number; band?: [number, number]; dot?: number }
  | { bars: number[]; hot?: number[]; kept?: number[]; line?: number[] }
  | { candles: [o: number, h: number, l: number, c: number][] };

const ART: Record<string, Art> = {
  "fresh-52-week-highs": { line: [0.15, 0.32, 0.26, 0.5, 0.42, 0.68, 0.62, 0.95], level: 0.95, dot: 7 },
  "six-month-breakouts": { line: [0.2, 0.5, 0.24, 0.5, 0.28, 0.48, 0.4, 0.95], level: 0.53, dot: 7 },
  "steady-uptrend": { line: [0.12, 0.28, 0.32, 0.5, 0.56, 0.74, 0.8, 0.95], second: [0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7], dot: 7 },
  "pullback-in-uptrend": { line: [0.08, 0.3, 0.5, 0.74, 0.95, 0.86, 0.7, 0.72], second: [0.05, 0.12, 0.2, 0.3, 0.4, 0.48, 0.54, 0.6], dot: 7 },
  "new-golden-cross": { line: [0.55, 0.4, 0.28, 0.26, 0.38, 0.58, 0.78, 0.95], second: [0.7, 0.66, 0.6, 0.55, 0.52, 0.52, 0.55, 0.6], dot: 5 },
  recovering: { line: [0.95, 0.72, 0.46, 0.2, 0.06, 0.12, 0.32, 0.5], dot: 7 },
  "quiet-range": { line: [0.5, 0.6, 0.42, 0.57, 0.44, 0.58, 0.46, 0.53], band: [0.36, 0.66], dot: 7 },
  "beating-nifty": { line: [0.2, 0.3, 0.38, 0.52, 0.62, 0.74, 0.84, 0.95], second: [0.2, 0.26, 0.24, 0.32, 0.3, 0.36, 0.34, 0.38], dot: 7 },
  oversold: { line: [0.85, 0.9, 0.7, 0.74, 0.5, 0.36, 0.18, 0.06], level: 0.2, dot: 7 },
  overbought: { line: [0.12, 0.08, 0.3, 0.26, 0.5, 0.64, 0.82, 0.94], level: 0.78, dot: 7 },
  "in-a-downtrend": { line: [0.95, 0.8, 0.84, 0.6, 0.5, 0.34, 0.24, 0.06], second: [0.98, 0.94, 0.9, 0.82, 0.74, 0.64, 0.55, 0.46], dot: 7 },
  "strength-leaders": { bars: [0.2, 0.3, 0.4, 0.5, 0.62, 0.76, 0.95], hot: [6] },
  "gaining-strength": { line: [0.3, 0.26, 0.32, 0.3, 0.44, 0.62, 0.8, 0.92], dot: 7 },
  "oneil-can-slim": { line: [0.86, 0.5, 0.22, 0.14, 0.3, 0.62, 0.84, 0.66, 0.7, 0.98], level: 0.86, dot: 9 },
  "minervini-trend-template": { line: [0.1, 0.22, 0.4, 0.5, 0.62, 0.72, 0.84, 0.95], second: [0.06, 0.1, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56], dot: 7 },
  "volume-surge": { bars: [0.22, 0.3, 0.24, 0.2, 0.32, 0.24, 0.95], hot: [6] },
  "rising-interest": { bars: [0.18, 0.2, 0.3, 0.4, 0.56, 0.72, 0.9], hot: [4, 5, 6] },
  "strong-day": { bars: [0.2, 0.26, 0.2, 0.28, 0.22, 0.26, 0.6], hot: [6], line: [0.5, 0.52, 0.48, 0.54, 0.5, 0.56, 0.98] },
  "bought-to-keep": { bars: [0.4, 0.36, 0.44, 0.38, 0.42, 0.4, 0.95], kept: [0.14, 0.12, 0.16, 0.13, 0.15, 0.14, 0.7] },
  "quiet-buying": { bars: [0.18, 0.2, 0.22, 0.34, 0.44, 0.52, 0.6], kept: [0.06, 0.07, 0.08, 0.2, 0.3, 0.38, 0.46], line: [0.82, 0.86, 0.81, 0.85, 0.82, 0.86, 0.84] },
  "sold-in-earnest": { bars: [0.3, 0.28, 0.32, 0.3, 0.28, 0.32, 0.8], kept: [0.1, 0.1, 0.12, 0.1, 0.1, 0.12, 0.6], line: [0.9, 0.92, 0.88, 0.9, 0.86, 0.88, 0.3] },
  "bullish-engulfing": { candles: [[0.95, 1, 0.75, 0.8], [0.78, 0.82, 0.55, 0.6], [0.55, 0.6, 0.3, 0.38], [0.3, 0.76, 0.24, 0.7]] },
  hammer: { candles: [[0.95, 1, 0.75, 0.8], [0.8, 0.84, 0.6, 0.64], [0.62, 0.66, 0.44, 0.5], [0.46, 0.58, 0, 0.56]] },
  "morning-star": { candles: [[0.98, 1, 0.8, 0.82], [0.8, 0.84, 0.3, 0.35], [0.22, 0.32, 0.12, 0.26], [0.32, 0.72, 0.28, 0.68]] },
  "bearish-engulfing": { candles: [[0.1, 0.3, 0.05, 0.26], [0.28, 0.5, 0.24, 0.46], [0.48, 0.72, 0.44, 0.66], [0.74, 0.8, 0.28, 0.36]] },
  "shooting-star": { candles: [[0.08, 0.28, 0.04, 0.24], [0.24, 0.42, 0.2, 0.38], [0.38, 0.56, 0.34, 0.52], [0.56, 1, 0.42, 0.46]] },
  "narrowest-day": { candles: [[0.2, 0.9, 0.1, 0.78], [0.74, 0.86, 0.22, 0.32], [0.34, 0.78, 0.26, 0.68], [0.5, 0.58, 0.44, 0.54]] },
  "sales-and-profit-up": { bars: [0.3, 0.4, 0.5, 0.62, 0.74, 0.86, 0.95], hot: [5, 6] },
  "best-quarter": { bars: [0.5, 0.56, 0.48, 0.95], hot: [3] },
  "back-to-profit": { bars: [-0.4, -0.3, -0.12, 0.55], hot: [3] },
  "margins-improving": { line: [0.2, 0.22, 0.36, 0.4, 0.56, 0.62, 0.8, 0.9], dot: 7 },
  "fast-growers": { bars: [0.1, 0.16, 0.24, 0.36, 0.52, 0.72, 0.95], hot: [6] },
  "steady-growers": { bars: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9], hot: [5] },
  "profit-sliding": { bars: [0.95, 0.8, 0.62, 0.4], hot: [3] },
  "shrinking-business": { bars: [0.95, 0.84, 0.72, 0.6, 0.46, 0.34], hot: [5] },
  "loss-making": { bars: [0.3, 0.14, -0.16, -0.42], hot: [3] },
};
const ICON: Record<string, LucideIcon> = {
  "quality-low-debt": ShieldCheck, "low-price-to-earnings": Tag, "dividend-payers": Coins, "wide-margins": Percent, "getting-healthier": HeartPulse, "clean-accounts": FileSearch, "magic-formula": Wand2,
  "profit-backed-by-cash": Banknote, "cutting-debt": Scale, "free-cash": Wallet, "targets-raised": Target, "promoters-buying": UserPlus, "management-upbeat": ThumbsUp, "growth-with-momentum": Rocket, "cheap-and-rising": Sparkles,
  "quality-on-a-dip": Gem, "profit-without-cash": Droplets, "accounts-to-question": CircleHelp, "promoters-selling": UserMinus, "more-shares": ArrowLeftRight, "thin-interest-cover": HandCoins, "targets-cut": TrendingDown,
  "management-careful": TriangleAlert, "heavy-debt": Weight, "very-high-pe": BadgePercent, "graham-careful-investor": Umbrella, "buffett-style-quality": Castle, "lynch-growth-at-a-fair-price": Sprout, "coffee-can": Coffee,
};
const FALLBACK: Record<string, LucideIcon> = { Investors: Umbrella, Results: ChartColumnIncreasing, Business: PiggyBank, Combined: TrendingUp, Caution: TriangleAlert };
export const GROUP_TINT: Record<string, string> = { Price: "--t-sky", Volume: "--t-sea", Candles: "--t-plum", Results: "--t-sun", Business: "--t-sea", Investors: "--t-sun", Combined: "--t-plum", Caution: "--t-clay" };

/** Whether a scan has a picture of its own rather than its group's. */
export const hasArt = (id: string) => id in ART || id in ICON;

const x = (i: number, n: number) => E + (i / Math.max(1, n - 1)) * (W - E * 2);
const y = (v: number) => H - E - v * (H - E * 2);
const path = (l: number[]) => l.map((v, i) => `${i ? "L" : "M"}${x(i, l.length).toFixed(1)} ${y(v).toFixed(1)}`).join("");

export function ScanArt({ id, group, className }: { id: string; group: string; className?: string }) {
  const art = ART[id];
  const tint = { ["--tint" as string]: `var(${GROUP_TINT[group] ?? "--brand"})` };
  if (!art) {
    const Icon = ICON[id] ?? FALLBACK[group] ?? TrendingUp;
    return <span aria-hidden style={tint} className={cn("icon-tile !h-12 !w-12", className)}><Icon className="h-5 w-5" /></span>;
  }
  const ink = "stroke-[rgb(var(--tint))]", fill = "fill-[rgb(var(--tint))]", soft = "fill-[rgb(var(--tint)/0.28)]";
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} style={tint} className={cn("h-12 w-[88px] shrink-0 rounded-md bg-[rgb(var(--tint)/0.07)]", className)}>
      {"candles" in art ? art.candles.map(([o, h, l, c], i) => {
        const cx = 16 + i * 19, up = c >= o;
        return <g key={i} className={up ? "col-in fill-accent stroke-accent" : "col-in from-top fill-danger stroke-danger"} style={{ ["--i" as string]: i }} opacity={i === 3 || i === 2 ? 1 : 0.5}><line x1={cx} x2={cx} y1={y(h)} y2={y(l)} strokeWidth={1.5} /><rect x={cx - 5} y={y(Math.max(o, c))} width={10} height={Math.max(2, Math.abs(y(o) - y(c)))} rx={1.5} stroke="none" /></g>;
      }) : "bars" in art ? (
        <>
          {art.bars.map((v, i) => {
            const n = art.bars.length, gap = 3, w = (W - E * 2 - gap * (n - 1)) / n, bx = E + i * (w + gap), floor = art.bars.some((b) => b < 0) ? 0.45 : 0;
            const top = floor + Math.max(0, v), low = floor + Math.min(0, v), kept = art.kept?.[i];
            return <g key={i} className={cn("col-in", v < 0 && "from-top")} style={{ ["--i" as string]: i }}><rect x={bx} y={y(top)} width={w} height={Math.max(2, y(low) - y(top))} rx={1.5} className={art.hot?.includes(i) ? fill : soft} />{kept !== undefined && <rect x={bx} y={y(kept)} width={w} height={y(0) - y(kept)} rx={1.5} className={fill} />}</g>;
          })}
          {art.line && <path d={path(art.line)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="line-in stroke-fg" />}
        </>
      ) : (
        <>
          {art.band && <rect x={0} width={W} y={y(art.band[1])} height={y(art.band[0]) - y(art.band[1])} className={soft} />}
          {art.level !== undefined && <line x1={0} x2={W} y1={y(art.level)} y2={y(art.level)} strokeWidth={1.2} strokeDasharray="3 3" className={ink} opacity={0.6} />}
          {art.second && <path d={path(art.second)} fill="none" strokeWidth={1.8} strokeLinecap="round" className={cn("line-in", ink)} opacity={0.4} />}
          <path d={path(art.line)} fill="none" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" className={cn("line-in", ink)} />
          {art.dot !== undefined && <circle cx={x(art.dot, art.line.length)} cy={y(art.line[art.dot])} r={3.6} strokeWidth={1.5} className="dot-in fill-mark stroke-card" />}
        </>
      )}
    </svg>
  );
}
