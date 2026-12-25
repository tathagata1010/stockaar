// Ten years of sector indices as a race: what ₹10,000 became in each, every second week.
import { EVENTS } from "./race-events";
import type { IndexFile } from "./index-days";
import { oncePer } from "./market-days";

export type SectorRace = {
  /** Every second week, oldest first. */
  weeks: string[];
  /** Rupees, one for each of `weeks`. The Nifty 50 is among them, marked `all`. */
  rows: { id: string; name: string; v: number[]; all?: boolean }[];
  events: { i: number; on: string; text: string }[];
};

export const sectorRace = oncePer((file: IndexFile): SectorRace | null => {
  // Counted back from the last week, so the race always ends today.
  const at: number[] = [];
  for (let i = file.weeks.length - 1; i >= 0; i -= 2) at.unshift(i);
  if (at.length < 52) return null;
  const rows = Object.entries(file.rows).filter(([id, r]) => id === "nifty-50" || (r.g === "Sectors" && r.w.slice(0, 5).some(Boolean) && r.w.at(-1))).map(([id, r]) => {
    const start = r.w.find((v): v is number => !!v)!;
    let last = start;
    return { id, name: r.n.replace(/^Nifty /, id === "nifty-50" ? "Nifty " : ""), v: at.map((i) => { last = r.w[i] ?? last; return Math.round((last / start) * 10_000); }), ...(id === "nifty-50" && { all: true }) };
  });
  const weeks = at.map((i) => file.weeks[i]);
  return rows.length < 5 ? null : { weeks, rows, events: EVENTS.flatMap(([day, text]) => { const i = weeks.findIndex((w) => w >= day); return i > 0 && weeks[0] <= day ? [{ i, on: day, text }] : []; }) };
});
