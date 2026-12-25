import { OG_SIZE, shareCard } from "@/lib/og";
import { SCANS } from "@/lib/scans";
import { APP_NAME } from "@/lib/constants";

export const alt = `${APP_NAME}: stock research that shows its working`;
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
