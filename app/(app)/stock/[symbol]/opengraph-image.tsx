import { NSE_SYMBOLS } from "@/lib/nse-symbols";
import { OG_SIZE, shareCard } from "@/lib/og";
import { asOfLabel } from "@/lib/scan-data";
import { STAGES } from "@/lib/screen";
import { getTechnicals } from "@/lib/technical-universe";
import { formatPct, symbolParam } from "@/lib/utils";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Share price over the past year, with its strength rating and trend";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ symbol: string }> }) {
  const symbol = symbolParam((await params).symbol);
  const entry = NSE_SYMBOLS.find((s) => s.symbol === symbol);
  const snap = await getTechnicals().catch(() => null);
  const t = snap?.rows[symbol];
  if (!entry || !t || !snap) {
    return shareCard({ kicker: "NSE stock research", title: entry?.name ?? "Indian stocks", facts: [], foot: "Every rule shown. Not investment advice." });
  }
  return shareCard({
    kicker: `${symbol} on NSE`,
    title: entry.name,
    spark: t.spark,
    facts: [
      ...(t.r1y === null ? [] : [{ label: "Past year", value: formatPct(t.r1y), tone: t.r1y >= 0 ? ("up" as const) : ("down" as const) }]),
      ...(t.strength === null ? [] : [{ label: "Strength, 1 to 99", value: String(t.strength) }]),
      ...(t.stage ? [{ label: "Trend", value: STAGES.find((s) => s.value === t.stage)!.label }] : []),
    ],
    foot: `Prices up to ${asOfLabel(snap.asOf)}. Not investment advice.`,
  });
}
