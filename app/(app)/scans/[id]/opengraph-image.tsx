import { OG_SIZE, shareCard } from "@/lib/og";
import { asOfLabel, getScanData } from "@/lib/scan-data";
import { findScan } from "@/lib/scans";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Stock scan with how many stocks pass it now";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const scan = findScan((await params).id);
  const data = await getScanData().catch(() => null);
  const past = scan && data?.snap.record.scans[scan.id];
  const any = data?.snap.record.any;
  return shareCard({
    kicker: "NSE stock scan",
    title: scan?.name ?? "Stock scans",
    facts: [
      ...(scan && data ? [{ label: "Stocks passing now", value: String(data.results.counts[scan.id]) }] : []),
      ...(past && any ? [{ label: "Beat the Nifty next month", value: `${past.beat}%` }, { label: "Any stock", value: `${any.beat}%` }] : []),
    ],
    foot: data ? `Prices up to ${asOfLabel(data.snap.asOf)}. Past results do not predict future ones. Not investment advice.` : "Every rule shown. Not investment advice.",
  });
}
