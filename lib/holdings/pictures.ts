// Someone's money as a hundred dots: which companies it sits in, which lines of work, and
// which holdings made the gain. Each picture comes with the sentence it is meant to show.
import { niftyWeightFor } from "@/lib/doctor/nifty-sector-weights";
import { asOrbits, shareOut, type Ink, type Look, type Tag } from "@/lib/dots";
import { mostOf, type Holding, type Worked } from "./work";

export type ViewId = "companies" | "sectors" | "gains";
/** What stands in the middle of a ring: a logo, or a few characters. */
export type Middle = { x: number; y: number; s?: string; text?: string };
export type View = { id: ViewId; label: string; says: string; key: string; /** How many rings it has at most. */ n: number; draw: (w: number, h: number) => { looks: Look[]; tags: Tag[]; middles: Middle[] } };

/** "Larsen & Toubro Infrastructure Finance" as "Larsen & Toubro Infrastructure": enough to know it by in a sentence. Never so short that it names another company. */
export function brief(n: string): string {
  const s = n.replace(/\s*\(.*\)$/, "").replace(/\s+(Ltd|Limited)\.?$/i, "");
  if (s.length <= 30) return s;
  const words = s.split(" ");
  while (words.length > 1 && words.join(" ").length > 30) words.pop();
  const out = words.join(" ");
  return /\b(of|and|&|the)$/i.test(out) ? s : out;
}
const pct = (v: number) => `${v > 0 && v < 1 ? "Under 1" : Math.round(v)}%`;

type Part = { v: number; big: string; small?: string; ink: Ink; s?: string; text?: string };
/** As many rings as a stage this wide has room to name, with the rest in one of their own. */
function rings(parts: Part[], w: number, h: number, rest: (n: number, v: number) => Part) {
  const wide = w >= 520, room = wide ? 8 : 6, list = parts.length > room ? [...parts.slice(0, room - 1), rest(parts.length - room + 1, parts.slice(room - 1).reduce((n, p) => n + p.v, 0))] : parts;
  const n = list.length, cols = wide ? (n <= 4 ? n : Math.ceil(n / 2)) : n === 4 ? 2 : Math.min(3, n), dots = shareOut(list.map((p) => p.v));
  const { looks, middles } = asOrbits(list.map((p, i) => ({ n: dots[i], ink: p.ink })), w, h, cols, { words: wide ? 40 : 54 });
  return {
    looks, middles: middles.map((m, i) => ({ x: m.x, y: m.y, s: list[i].s, text: list[i].text })),
    tags: middles.map((m, i): Tag => ({ x: m.x, y: m.below, at: "below", big: list[i].big, small: list[i].small, wide: m.wide - 8 })),
  };
}

export function viewsOf(w: Worked): View[] {
  const top = w.holdings[0], views: View[] = [];
  if (!top || !(w.value > 0)) return [];
  const three = w.holdings.slice(0, 3).reduce((n, h) => n + h.share, 0), key = w.holdings.map((h) => h.s).join();
  const others = (n: number, v: number): Part => ({ v, big: pct((v / w.value) * 100), small: "All the others", ink: "soft", text: `+${n}` });
  views.push({
    id: "companies", label: "Companies", key, n: w.holdings.length,
    says: w.holdings.length === 1 ? `All of it is in ${brief(top.n)}.` : top.share > 25 ? `${brief(top.n)} alone is ${Math.round(top.share)} of every 100 rupees you hold.` : w.holdings.length > 4 && three > 55 ? `Three companies hold ${Math.round(three)} of every 100 rupees.` : `${brief(top.n)} is the largest, at ${Math.round(top.share)} of every 100 rupees.`,
    draw: (W, H) => rings(w.holdings.map((h) => ({ v: h.value, big: pct(h.share), small: brief(h.n), ink: h.gain >= 0 ? "up" : "down", s: h.s })), W, H, others),
  });
  const s = w.sectors[0], usual = niftyWeightFor(s.c);
  views.push({
    id: "sectors", label: "Sectors", key, n: w.sectors.length,
    says: w.sectors.length === 1 ? `Everything is in ${s.c}.` : usual > 0 && s.share > usual * 1.3 ? `${s.c} is ${Math.round(s.share)} of every 100 rupees. In the Nifty 50 it is about ${Math.round(usual)}.` : s.share > 40 ? `${s.c} is ${Math.round(s.share)} of every 100 rupees.` : `Spread over ${w.sectors.length} lines of work. ${s.c} is the largest, at ${pct(s.share)}.`,
    draw: (W, H) => rings(w.sectors.map((x) => ({ v: x.value, big: x.c, ink: x.share > 40 && w.sectors.length > 1 ? "warn" : "d1", text: `${Math.round(x.share)}%` })), W, H, (n, v) => ({ v, big: `${n} others`, ink: "soft", text: `${Math.round((v / w.value) * 100)}%` })),
  });
  const { up, down, two } = mostOf(w), all = up.reduce((n, h) => n + h.gain, 0), lost = down.reduce((n, h) => n - h.gain, 0);
  if (all + lost > 0 && up.length + down.length > 1) {
    const worst = down[0], share = (h: Holding): Part => ({ v: Math.abs(h.gain), big: `${h.gain > 0 ? "+" : "-"}${Math.round(Math.abs(h.gainPct))}%`, small: brief(h.n), ink: h.gain > 0 ? "up" : "down", s: h.s });
    views.push({
      id: "gains", label: "Gains", key, n: up.length + down.length,
      says: !up.length ? "Every holding is below what you paid." : lost > all * 0.5 && worst ? `${brief(worst.n)} has cost you the most so far.` : up.length > 2 && two > 55 ? `${brief(up[0].n)} and ${brief(up[1].n)} made ${Math.round(two)} of every 100 rupees gained.` : !down.length ? "Every holding is above what you paid." : `${up.length} of ${w.holdings.length} are above what you paid.`,
      draw: (W, H) => rings([...up, ...down].sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain)).map(share), W, H, (n, v) => ({ v, big: "The rest", small: "Small gains and losses", ink: "soft", text: `+${n}` })),
    });
  }
  return views;
}
