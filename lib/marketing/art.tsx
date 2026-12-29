// The site's name and letters, for the pictures drawn here: the ones on posts and the banners.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { BRAND } from "./brand";

export const PAPER = "#f9f8f5";
export const MARK = "#e08c00";
export const FAMILY = "Plex, Rupee";

let held: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }[]> | null = null;
const file = async (name: string, from: string, weight: 400 | 600) => ({ name, data: await readFile(join(process.cwd(), "app/fonts", from)), weight, style: "normal" as const });
/** The same files the site's own pictures use (lib/card-art.tsx). */
export const letters = () => (held ??= Promise.all([
  file("Plex", "card-400.ttf", 400), file("Plex", "card-600.ttf", 600), file("Rupee", "card-rupee-400.ttf", 400), file("Rupee", "card-rupee-600.ttf", 600),
]).catch((e) => { held = null; throw e; }));

/** The logo: the "o" of the name is a dot. */
export function Name({ size, color }: { size: number; color: string }) {
  const dot = Math.round(size * 0.52), [a, b] = BRAND === "Bazaardots" ? ["bazaard", "ts"] : [BRAND.toLowerCase(), ""];
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: size, fontWeight: 600, lineHeight: 1.2, letterSpacing: -size * 0.02, color }}>
      {a}<div style={{ width: dot, height: dot, borderRadius: dot, background: MARK, margin: `${Math.round(size * 0.2)}px ${Math.round(size * 0.035)}px 0 ${Math.round(size * 0.02)}px` }} />{b}
    </div>
  );
}
