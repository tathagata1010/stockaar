import { OG_SIZE, shareCard } from "@/lib/og";
import { SCANS } from "@/lib/scans";

export const alt = "Stockaar: stock research that shows its working";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return shareCard({
    kicker: "Free NSE stock research",
    title: "Stock research that shows its working",
    facts: [{ label: "Companies", value: "750" }, { label: "Ready-made scans", value: String(SCANS.length) }, { label: "Price", value: "Free" }],
    foot: "Every rule shown. Not investment advice.",
  });
}
