// What is different on the desk since this person last looked. Only what the rows said is
// kept, in this browser, so tomorrow's rows can be set beside today's.
import type { Desk, DeskRow } from "./desk";
import type { FeatureId } from "./journeys";

type Said = Partial<Record<FeatureId, Record<string, string>>>;
/** Today's rows, and those of the last day before today that the desk was open. */
export type Kept = { day: string; now: Said; before: { day: string; said: Said } | null };

const keyOf = (r: DeskRow) => `${r.symbol ?? ""}${r.label}`;
const said = (desk: Desk): Said => Object.fromEntries(Object.entries(desk).map(([id, c]) => [id, Object.fromEntries(c.rows.map((r) => [keyOf(r), r.value ?? ""]))]));

/** Files today's desk away. The first look on a new day moves the last one to `before`. */
export function keepDesk(kept: Kept | null, desk: Desk, day: string): Kept {
  if (kept?.day === day) return { ...kept, now: said(desk) };
  return { day, now: said(desk), before: kept ? { day: kept.day, said: kept.now } : null };
}

const number = (v: string | undefined) => { const m = /^[+-]?[\d,]+(\.\d+)?/.exec(v ?? ""); return m ? Number(m[0].replace(/,/g, "")) : null; };

/** Marks each row that is new, or whose count changed, since the last look. */
export function sinceLast(id: FeatureId, rows: DeskRow[], kept: Kept | null): DeskRow[] {
  const was = kept?.before?.said[id];
  if (!was) return rows;
  return rows.map((r) => {
    const old = was[keyOf(r)];
    if (old === undefined) return { ...r, since: "New" };
    const a = number(old), b = number(r.value);
    const by = a === null || b === null ? 0 : Math.round((b - a) * 10) / 10;
    return by ? { ...r, since: `${by > 0 ? "+" : "−"}${Math.abs(by)}` } : r;
  });
}

/** "since yesterday", "since Tuesday", "since 12 Dec". */
export function sinceWords(day: string, today: string): string {
  const gap = Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000), d = new Date(day);
  if (gap <= 1) return "since yesterday";
  return `since ${gap < 7 ? d.toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" }) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}`;
}
