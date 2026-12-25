import { ImageResponse } from "next/og";

// Share cards. Most links here travel by WhatsApp, where this picture is what people
// see first, so each one carries a real fact and not just the logo.
export const OG_SIZE = { width: 1200, height: 630 };
const INK = "#182642";
const MUTED = "#5e6674";
const UP = "#087a48";
const DOWN = "#c4262e";

export type Card = {
  kicker: string;
  title: string;
  facts: { label: string; value: string; tone?: "up" | "down" }[];
  spark?: number[];
  foot: string;
};

export function shareCard(c: Card): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", background: "#ffffff", color: INK }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 36, fontWeight: 700 }}>bazaard<div style={{ width: 19, height: 19, borderRadius: 10, background: "#e08c00", margin: "7px 1px 0 -1px" }} />ts</div>
          <div style={{ display: "flex", fontSize: 26, color: MUTED }}>{c.kicker}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: c.title.length > 34 ? 58 : 72, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5 }}>{c.title}</div>
          </div>
          {c.spark && c.spark.length > 1 && <Spark points={c.spark} />}
        </div>
        <div style={{ display: "flex", gap: 56 }}>
          {c.facts.map((f) => (
            <div key={f.label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 24, color: MUTED }}>{f.label}</div>
              <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: f.tone === "up" ? UP : f.tone === "down" ? DOWN : INK }}>{f.value}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", borderTop: "2px solid #e2e5ea", paddingTop: 20, fontSize: 22, color: MUTED }}>{c.foot}</div>
      </div>
    ),
    OG_SIZE,
  );
}

function Spark({ points }: { points: number[] }) {
  const w = 420;
  const h = 170;
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  const d = points.map((v, i) => `${i ? "L" : "M"}${((i / (points.length - 1)) * (w - 6) + 3).toFixed(1)} ${(h - 4 - ((v - min) / span) * (h - 8)).toFixed(1)}`).join(" ");
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}><path d={d} fill="none" stroke={points[points.length - 1] >= points[0] ? UP : DOWN} strokeWidth={5} strokeLinejoin="round" /></svg>;
}
