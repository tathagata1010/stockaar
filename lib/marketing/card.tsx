import { ImageResponse } from "next/og";
import { FAMILY, letters, Name, PAPER } from "./art";
import type { CardSpec, Tone } from "./types";
import { DISCLAIMER } from "./text";

// The picture on each post. Same rules as the site (app/globals.css): content on the
// site's paper, ink for text, green and red only for direction, marigold only
// in the dot of the name, no gradients, glow or shine. Tables over decoration.
export const CARD_FORMATS = {
  landscape: { width: 1200, height: 630 },
  square: { width: 1080, height: 1080 },
  /** Phone-screen size: video intro and outro screens, Instagram and YouTube Shorts. */
  story: { width: 1080, height: 1920 },
} as const;
export type CardFormat = keyof typeof CARD_FORMATS;

const INK = "#182642";
const TEXT = "#12161e";
const MUTED = "#5e6674";
const RULE = "#e2e5ea";
const UP = "#087a48";
const DOWN = "#c4262e";

const colour = (t: Tone | undefined) => (t === "up" ? UP : t === "down" ? DOWN : TEXT);
/** The font has no signs for these two. */
const inFont = (s: string) => s.replace(/\s*≤\s*/g, " up to ").replace(/\s*≥\s*/g, " at least ").trim();
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).replace(/[\s,;:–-]+$/, "")}…` : s);

export function MarketingCard({ spec, format, site }: { spec: CardSpec; format: CardFormat; site: string }) {
  const story = format === "story";
  // The square and story layouts share their spacing; story is taller and larger.
  const square = format !== "landscape";
  const pad = story ? 84 : square ? 72 : 56;
  const longTitle = spec.title.length > (square ? 26 : 40);
  const maxRows = story ? 10 - (spec.facts?.length ? 2 : 0) : square ? (longTitle ? 7 : 8) - (spec.facts?.length ? 2 : 0) : spec.facts?.length ? 3 : longTitle ? 4 : 5;
  const rows = spec.table?.rows.slice(0, maxRows) ?? [];
  const align = spec.table?.align ?? [];
  const titleSize = story ? (spec.title.length > 40 ? 74 : 92) : spec.title.length > 40 ? (square ? 60 : 50) : square ? 72 : 62;
  const cols = spec.table?.head.length ?? 1;
  // A short list of sentences, such as what a feature does, gets a second line for each.
  const sentences = !square && cols === 1 && rows.length <= 3 && !longTitle && !spec.facts?.length;
  const cell = story ? 36 : square ? 30 : sentences ? 24 : 26;
  const widths = spec.table?.widths ?? Array.from({ length: cols }, (_, i) => (i === 0 ? 2.4 : 1));
  const total = widths.reduce((a, b) => a + b, 0);
  const inner = CARD_FORMATS[format].width - pad * 2;
  // Long cells are cut rather than wrapped, so the picture never runs into its footer.
  // Square pictures have room for two lines a cell when the table is short.
  const lines = story && rows.length <= 6 ? 3 : (square && rows.length <= 5) || sentences ? 2 : 1;
  const maxChars = widths.map((w) => Math.max(4, Math.floor((inner * w) / total / (cell * 0.52)) - 1) * lines);

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: `${pad - 8}px ${pad}px ${pad - 16}px`, background: PAPER, color: TEXT, fontFamily: FAMILY, lineHeight: 1.2 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Name size={square ? 44 : 38} color={INK} />
        <div style={{ display: "flex", fontSize: square ? 26 : 24, color: MUTED }}>{spec.kicker}</div>
      </div>

      <div style={{ display: "flex", marginTop: story ? 140 : square ? 44 : 30, fontSize: titleSize, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.2, color: INK }}>{spec.title}</div>

      {spec.facts?.length ? (
        <div style={{ display: "flex", gap: square ? 48 : 52, marginTop: square ? 44 : 26, flexWrap: "wrap" }}>
          {spec.facts.map((f) => (
            <div key={f.label} style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: square ? 26 : 22, color: MUTED }}>{f.label}</div>
              <div style={{ display: "flex", fontSize: square ? 50 : 42, fontWeight: 700, color: colour(f.tone) }}>{f.value}</div>
            </div>
          ))}
        </div>
      ) : null}

      {rows.length ? (
        <div style={{ display: "flex", flexDirection: "column", marginTop: square ? 44 : 24 }}>
          <div style={{ display: "flex", borderBottom: `2px solid ${RULE}`, paddingBottom: 8 }}>
            {spec.table!.head.map((h, i) => (
              <div key={h || i} style={{ display: "flex", flex: widths[i], justifyContent: align[i] === "right" ? "flex-end" : "flex-start", fontSize: cell - 6, color: MUTED }}>{h}</div>
            ))}
          </div>
          {rows.map((r, j) => (
            <div key={j} style={{ display: "flex", borderBottom: `1px solid ${RULE}`, padding: `${square ? 12 : 8}px 0` }}>
              {r.cells.map((c, i) => (
                <div key={i} style={{ display: "flex", flex: widths[i], justifyContent: align[i] === "right" ? "flex-end" : "flex-start", fontSize: cell, fontWeight: i === 0 ? 600 : 400, color: colour(r.tones?.[i]), paddingRight: i < r.cells.length - 1 ? 16 : 0, overflow: "hidden", whiteSpace: lines === 1 ? "nowrap" : "normal", lineHeight: 1.25 }}>
                  {cut(inFont(c), maxChars[i])}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}

      {spec.note ? <div style={{ display: "flex", marginTop: square ? 28 : 16, fontSize: square ? 24 : 20, color: MUTED, lineHeight: 1.35 }}>{inFont(spec.note)}</div> : null}

      <div style={{ display: "flex", flex: 1 }} />
      <div style={{ display: "flex", justifyContent: "space-between", borderTop: `2px solid ${RULE}`, paddingTop: 16, fontSize: square ? 22 : 20, color: MUTED }}>
        <div style={{ display: "flex" }}>{DISCLAIMER}</div>
        <div style={{ display: "flex", color: INK }}>{site}</div>
      </div>
    </div>
  );
}

export async function cardResponse(spec: CardSpec, format: CardFormat, site: string, headers?: Record<string, string>): Promise<ImageResponse> {
  return new ImageResponse(<MarketingCard spec={spec} format={format} site={site} />, { ...CARD_FORMATS[format], fonts: await letters(), headers });
}

/** PNG bytes, for scripts that upload the picture themselves. */
export async function renderCard(spec: CardSpec, format: CardFormat, site: string): Promise<Buffer> {
  return Buffer.from(await (await cardResponse(spec, format, site)).arrayBuffer());
}
