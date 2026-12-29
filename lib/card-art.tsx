// Draws a card (lib/cards.ts) in the three shapes people send: a link's preview, a square for a
// chat, and a phone screen for a status or a story. The site's paper, its font and its dots, so
// a picture is known for ours before the name is read. No gradients, glow or shine.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Card } from "./cards";
import type { Ink } from "./dots";
import { apart } from "./field";
import { siteUrl } from "./seo";

export const SHAPES = { wide: { width: 1200, height: 630 }, square: { width: 1080, height: 1080 }, tall: { width: 1080, height: 1920 } } as const;
export type Shape = keyof typeof SHAPES;

const PAPER = "#f9f8f5", FG = "#12161e", MID = "#3a4250", MARK = "#e08c00";
const INK: Record<Ink, string> = { up: "#087a48", down: "#c4262e", warn: "#9e5c00", d1: "#2f62c4", d2: "#cc6228", d3: "#0a8f7c", d4: "#8a5bb5", soft: "#cfccc4", mark: MARK, fg: FG };

let held: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }[]> | null = null;
const file = (name: string) => readFile(join(process.cwd(), "app/fonts", name));
const fonts = () => (held ??= Promise.all([
  file("card-400.ttf").then((data) => ({ name: "Plex", data, weight: 400 as const, style: "normal" as const })), file("card-600.ttf").then((data) => ({ name: "Plex", data, weight: 600 as const, style: "normal" as const })),
  file("card-rupee-400.ttf").then((data) => ({ name: "Rupee", data, weight: 400 as const, style: "normal" as const })), file("card-rupee-600.ttf").then((data) => ({ name: "Rupee", data, weight: 600 as const, style: "normal" as const })),
]).catch((e) => { held = null; throw e; }));

/** Lines the words take at a size, a little on the safe side. */
const lines = (text: string, size: number, wide: number) => {
  let n = 1, at = 0;
  for (const word of text.split(" ")) { const w = (word.length + 1) * size * 0.545; if (at && at + w > wide) { n++; at = 0; } at += w; }
  return n;
};
/** The largest size at which the words fit the room. */
export function fit(c: Pick<Card, "head" | "tail" | "more">, wide: number, tall: number, sizes: number[], small: number): { size: number; fits: boolean } {
  const more = c.more ? lines(c.more, small, wide) * small * 1.4 + small * 0.8 : 0;
  const needs = (s: number) => (lines(c.head, s, wide) + (c.tail ? lines(c.tail, s, wide) : 0)) * s * 1.14 + more;
  const size = sizes.find((s) => needs(s) <= tall);
  return { size: size ?? sizes.at(-1)!, fits: size !== undefined };
}

/** Where everything goes in each shape. */
export const LAYOUT = {
  wide: { pad: 56, top: 48, foot: 40, name: 34, small: 25, words: { w: 590, h: 420 }, art: { w: 460, h: 440 }, sizes: [58, 52, 47, 42, 38, 34, 30] },
  square: { pad: 64, top: 56, foot: 48, name: 42, small: 31, words: { w: 952, h: 340 }, art: { w: 952, h: 470 }, sizes: [72, 64, 57, 51, 46, 41, 36] },
  // A status has the phone's own bars over its top and bottom, so nothing is put there.
  tall: { pad: 76, top: 230, foot: 270, name: 50, small: 38, words: { w: 928, h: 500 }, art: { w: 928, h: 700 }, sizes: [88, 78, 70, 62, 56, 50, 44] },
} as const;

export async function drawCard(c: Card, shape: Shape): Promise<ImageResponse> {
  const L = LAYOUT[shape], { size } = fit(c, L.words.w, L.words.h, [...L.sizes], L.small), a = c.art(L.art.w, L.art.h), wide = shape === "wide", label = shape === "tall" ? 28 : wide ? 19 : 25;
  const words = (
    <div style={{ display: "flex", flexDirection: "column", width: L.words.w, letterSpacing: -size * 0.022, fontSize: size, fontWeight: 600, lineHeight: 1.14 }}>
      <div style={{ display: "flex", textWrap: "balance" }}>{c.head}</div>
      {c.tail && <div style={{ display: "flex", color: MID, textWrap: "balance" }}>{c.tail}</div>}
      {c.more && <div style={{ display: "flex", marginTop: L.small * 0.8, fontSize: L.small, fontWeight: 400, letterSpacing: 0, lineHeight: 1.4, color: MID, textWrap: "balance" }}>{c.more}</div>}
    </div>
  );
  const picture = (
    <div style={{ display: "flex", position: "relative", width: L.art.w, height: L.art.h, flexShrink: 0 }}>
      <svg width={L.art.w} height={L.art.h} viewBox={`0 0 ${L.art.w} ${L.art.h}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {a.looks.map((l, i) => <circle key={i} cx={l.x.toFixed(1)} cy={l.y.toFixed(1)} r={l.r.toFixed(1)} fill={INK[l.c]} fillOpacity={l.a ?? 1} />)}
      </svg>
      {a.chips && apart(a.chips, label, L.art.w, L.art.h).map((t) => (
        <div key={t.text} style={{ display: "flex", position: "absolute", left: t.x - 200, top: t.y - label * 0.86, width: 400, justifyContent: "center" }}>
          <div style={{ display: "flex", padding: `${label * 0.16}px ${label * 0.62}px`, borderRadius: 99, border: `2px solid ${t.on ? MARK : "#dcd9d1"}`, background: "#ffffff", fontSize: label, lineHeight: 1.2 }}>{t.text}<span style={{ marginLeft: label * 0.32, fontWeight: 600 }}>{t.n}</span></div>
        </div>
      ))}
      {a.tags?.map((t) => (
        <div key={t.big + t.small} style={{ display: "flex", position: "absolute", flexDirection: "column", ...(t.at === "right" ? { left: t.x, top: t.y - label * 1.35 } : { left: t.x - 160, top: t.at === "above" ? t.y - label * 2.7 : t.y, width: 320, alignItems: "center" }) }}>
          <div style={{ display: "flex", fontSize: label * 1.3, fontWeight: 600, lineHeight: 1.2 }}>{t.big}</div>
          {t.small && <div style={{ display: "flex", fontSize: label * 0.94, color: MID, lineHeight: 1.25 }}>{t.small}</div>}
        </div>
      ))}
    </div>
  );
  const dot = L.name * 0.52;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: `${L.top}px ${L.pad}px ${L.foot}px`, background: PAPER, color: FG, fontFamily: "Plex, Rupee" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: L.name, fontWeight: 600 }}>bazaard<div style={{ width: dot, height: dot, borderRadius: 99, background: MARK, margin: `${L.name * 0.2}px 1px 0 0` }} />ts</div>
          <div style={{ display: "flex", justifyContent: "flex-end", maxWidth: L.words.w * (wide ? 1.1 : 0.62), fontSize: L.small * 0.94, color: MID, textAlign: "right" }}>{c.kicker.length > 44 ? `${c.kicker.slice(0, 43).trimEnd()}…` : c.kicker}</div>
        </div>
        {wide ? <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "space-between" }}>{words}{picture}</div>
          : <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-around" }}>{words}{picture}</div>}
        {/* Someone sent the picture alone still learns where it came from. */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: L.small * 0.8, color: MID }}><div style={{ display: "flex", maxWidth: L.words.w * (wide ? 1.1 : 0.66), textWrap: "balance" }}>{c.foot}</div><div style={{ display: "flex", color: FG, fontWeight: 600, fontSize: L.small * 0.94 }}>{siteUrl().replace(/^https?:\/\/(www\.)?/, "")}</div></div>
      </div>
    ),
    { ...SHAPES[shape], fonts: await fonts() },
  );
}
