// Outreach to finance creators and newsletters, kept deliberately small and polite:
// the founder fills in and approves every row by hand, each person gets one email
// ever (no follow-ups), at most a few go out a day, every email says how to opt out,
// and anyone who says no goes on a list that is checked before every send.
// Pure logic here; scripts/marketing/outreach.mts does the files and the sending.
import { BRAND } from "./brand";
import { figuresFrom } from "./explain";
import { isClean } from "./text";

/** `notes` is for the founder; `liked` (something specific of theirs the founder liked) is the only thing a pitch's opening line may be written from. */
export const COLUMNS = ["id", "name", "kind", "platform", "url", "language", "focus", "size", "contact", "contact_source", "status", "notes", "liked", "last_contacted"] as const;
export type Column = (typeof COLUMNS)[number];
export type Creator = Record<Column, string>;

/** new: needs review. drafted: pitch written, read it. approved: the founder said send. Then sent, replied, declined or skip. */
export const STATUSES = ["new", "drafted", "approved", "sent", "replied", "declined", "skip"] as const;

export const DAILY_CAP_DEFAULT = 5;
/** However the cap is set, never more than this in a day. */
export const DAILY_CAP_MAX = 20;
export const OPT_OUT = `If you would rather I did not write again, reply "no" and you will not hear from me again.`;

// ---------------------------------------------------------------- CSV

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

const quote = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function readCreators(text: string): Creator[] {
  const [head, ...rows] = parseCsv(text);
  if (!head) return [];
  const at = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name);
  return rows.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, (r[at(c)] ?? "").trim()])) as Creator);
}

export const writeCreators = (rows: Creator[]) => `${[COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => quote(r[c] ?? "")).join(","))].join("\n")}\n`;

// ---------------------------------------------------------------- checks

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i;
export const isEmail = (s: string) => EMAIL.test(s.trim());

/** Why a row may not be emailed, or null if it may. */
export function blockedReason(c: Creator, doNotContact: Set<string>): string | null {
  if (c.status !== "approved") return `status is "${c.status || "empty"}", not "approved"`;
  if (!isEmail(c.contact)) return "contact is not an email address";
  // The address must be one the creator published for this purpose, and the founder must say where.
  if (!c.contact_source.trim()) return "contact_source is empty: say where the creator published this address";
  if (c.last_contacted) return `already written to on ${c.last_contacted}; there are no follow-ups`;
  if (doNotContact.has(c.contact.trim().toLowerCase()) || doNotContact.has(c.id.toLowerCase())) return "on the do-not-contact list";
  return null;
}

/** The approved rows that may go out today, within the cap. */
export function pickToSend(rows: Creator[], doNotContact: Set<string>, opts: { cap: number; sentToday: number; hasPitch: (id: string) => boolean }): { send: Creator[]; held: { id: string; why: string }[] } {
  const room = Math.max(0, Math.min(opts.cap, DAILY_CAP_MAX) - opts.sentToday);
  const send: Creator[] = [];
  const held: { id: string; why: string }[] = [];
  const seen = new Set<string>();
  for (const c of rows) {
    if (c.status !== "approved") continue;
    const why = blockedReason(c, doNotContact) ?? (!opts.hasPitch(c.id) ? "no pitch file; run draft first" : null) ?? (seen.has(c.contact.toLowerCase()) ? "same address as another row" : null);
    if (why) held.push({ id: c.id, why });
    else if (send.length >= room) held.push({ id: c.id, why: "daily cap reached; goes out on a later day" });
    else {
      send.push(c);
      seen.add(c.contact.toLowerCase());
    }
  }
  return { send, held };
}

// ---------------------------------------------------------------- pitches

export type Pitch = { subject: string; body: string };

const greeting = (c: Creator) => (c.kind === "person" ? c.name.split(/\s+/).find((w) => !/^(ca|dr|mr|ms|mrs)\.?$/i.test(w)) ?? c.name : `${c.name} team`);
/** "watching your YouTube videos" or "reading your newsletter". */
function whatTheyMake(c: Creator): string {
  const p = c.platform.trim();
  if (/youtube/i.test(p)) return "watching your YouTube videos";
  if (/instagram|reels/i.test(p)) return "watching your Instagram posts";
  if (/podcast/i.test(p)) return "listening to your podcast";
  return p ? `reading your ${p.toLowerCase()}` : "following your work";
}

/** A short, honest email. `opening` is an optional first line written for this person. */
export function pitchFor(c: Creator, opts: { link: string; scans: number; sender: string; opening?: string | null }): Pitch {
  const opening = opts.opening?.trim() || `I have been ${whatTheyMake(c)}${c.focus ? ` about ${c.focus}` : ""}.`;
  const body = [
    `Hi ${greeting(c)},`,
    "",
    opening,
    "",
    `I built ${BRAND}, a free research site for NSE stocks: ${opts.link}`,
    "",
    `Each of its ${opts.scans} stock scans shows its exact rule, and the price scans show how they did over the past year against a stock picked at random, including the ones that did no better. It also sums up each company's latest earnings call in three lines, and every line opens to the sentence it came from.`,
    "",
    `I thought it might be useful for your own research. It is free and needs no login. I am not asking for a post or a mention, and nothing is being paid for; I would simply value your honest opinion, good or bad.`,
    "",
    "Thank you for reading,",
    opts.sender,
    "",
    `${BRAND} shares information only. It is not investment advice.`,
    OPT_OUT,
  ].join("\n");
  return { subject: "A free stock research site that shows when its own scans fail", body };
}

/** Accepts a model-written opening line only if it is short, plain and adds no figures. */
export function acceptOpening(line: string | null, c: Creator): string | null {
  const s = (line ?? "").replace(/^["'\s]+|["'\s]+$/g, "").replace(/\s+/g, " ");
  if (!s || s.length > 220 || /\n/.test(s)) return null;
  if (!isClean(s) || !figuresFrom(s, `${c.focus} ${c.liked} ${c.name}`)) return null;
  if (/\b(huge fan|love your|amazing|incredible|viral|followers)\b/i.test(s)) return null;
  return s;
}

/** Pitch files: a Subject line, a blank line, then the body. */
export const pitchFile = (p: Pitch) => `Subject: ${p.subject}\n\n${p.body}\n`;
export function readPitchFile(text: string): Pitch | null {
  const m = text.replace(/\r\n/g, "\n").match(/^Subject:\s*(.+)\n\n([\s\S]+)$/);
  if (!m) return null;
  const body = m[2].trim();
  // A pitch edited by hand must still carry the opt-out line.
  return { subject: m[1].trim(), body: body.includes(OPT_OUT) ? body : `${body}\n\n${OPT_OUT}` };
}
