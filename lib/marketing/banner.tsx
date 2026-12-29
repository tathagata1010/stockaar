import { ImageResponse } from "next/og";
import { siteUrl } from "@/lib/seo";
import { FAMILY, letters, Name, PAPER } from "./art";

// Header and cover pictures for each network's profile page, in the site's flat
// style: paper, ink text, marigold only in the dot of the name.
export const BANNERS = {
  // X and Bluesky put the round picture over the bottom left, and a back button over the top left.
  "x-header": { width: 1500, height: 500, safe: { width: 1200, height: 300 }, move: { x: 112, y: -28 } },
  "linkedin-cover": { width: 1584, height: 396, safe: { width: 1300, height: 300 } },
  "linkedin-page-cover": { width: 1128, height: 191, safe: { width: 1000, height: 160 } },
  "youtube-banner": { width: 2560, height: 1440, safe: { width: 1546, height: 423 } },
  "facebook-cover": { width: 1640, height: 624, safe: { width: 1400, height: 460 } },
} satisfies Record<string, { width: number; height: number; safe: { width: number; height: number }; move?: { x: number; y: number } }>;
export type BannerKind = keyof typeof BANNERS;

const INK = "#182642";
const MUTED = "#5e6674";
const RULE = "#e2e5ea";

export function Banner({ kind }: { kind: BannerKind }) {
  const { width, height, safe, move = { x: 0, y: 0 } }: { width: number; height: number; safe: { width: number; height: number }; move?: { x: number; y: number } } = BANNERS[kind];
  // Everything sits inside the area each network never crops.
  const scale = Math.min(safe.width / 1300, safe.height / 300);
  const s = (n: number) => Math.round(n * scale);
  return (
    <div style={{ width, height, display: "flex", alignItems: "center", justifyContent: "center", background: PAPER, fontFamily: FAMILY }}>
      <div style={{ width: safe.width, height: safe.height, display: "flex", alignItems: "center", justifyContent: "center", gap: s(48), position: "relative", left: move.x, top: move.y }}>
        <div style={{ display: "flex", flexDirection: "column", width: s(700) }}>
          <Name size={s(96)} color={INK} />
          <div style={{ display: "flex", fontSize: s(34), color: INK, marginTop: s(6) }}>Stock research that shows its working</div>
          <div style={{ display: "flex", fontSize: s(22), color: MUTED, marginTop: s(12) }}>{new URL(siteUrl()).host} · Free · Stocks and mutual funds</div>
          <div style={{ display: "flex", fontSize: s(20), color: MUTED, marginTop: s(4) }}>Information only, not investment advice</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", width: s(440), borderLeft: `${Math.max(2, s(3))}px solid ${RULE}`, paddingLeft: s(32) }}>
          {["Scans with their track records", "Mutual funds against their index", "Search in English or Hindi"].map((t) => (
            <div key={t} style={{ display: "flex", fontSize: s(27), color: INK, padding: `${s(7)}px 0` }}>{t}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

export async function renderBanner(kind: BannerKind): Promise<Buffer> {
  const { width, height } = BANNERS[kind];
  return Buffer.from(await new ImageResponse(<Banner kind={kind} />, { width, height, fonts: await letters() }).arrayBuffer());
}
