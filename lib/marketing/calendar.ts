// Whether a slot should post today, decided from the Nifty's own trading dates, so
// exchange holidays need no list: a session is wrapped exactly once, and nothing
// goes out on a day the market did not open.
import { previousWeekday } from "./text";
import type { Slot } from "./types";

export type SlotDecision =
  /** `savedOnly`: the market has reopened since, so only posts already written for that session are right. */
  | { go: true; session: string; savedOnly?: true }
  | { go: false; why: string };

/**
 * morning: the wrap of the latest session, posted the next weekday before the open.
 *          After a holiday the latest session is older than the previous weekday, and was wrapped already.
 *          Started late, with the market open, it may still send the wrap written the evening before.
 * evening: today's scans and calls, only if the market traded today.
 * short: the day's talked-about topic as a video, on the same days as the evening posts.
 * talk: a money topic everybody talks about, as a video, every day. Dated by the calendar, not the session.
 * midday, weekly, whats-new, monthly: always (midday is about the site, not the market).
 */
export function decideSlot(slot: Slot, today: string, latestSession: string | null, sessionBefore: string | null = null): SlotDecision {
  if (!latestSession) return { go: false, why: "could not tell when the market last traded" };
  if (slot === "morning") {
    if (latestSession === today && sessionBefore && sessionBefore === previousWeekday(today)) return { go: true, session: sessionBefore, savedOnly: true };
    if (latestSession === today) return { go: false, why: "the market is already open today; the morning post goes out before the open" };
    return latestSession === previousWeekday(today) ? { go: true, session: latestSession } : { go: false, why: `the latest session (${latestSession}) was wrapped on an earlier morning` };
  }
  if (slot === "evening" || slot === "short") return latestSession === today ? { go: true, session: today } : { go: false, why: `the market did not trade today (latest session ${latestSession})` };
  return { go: true, session: slot === "talk" ? today : latestSession };
}

/** Which posts of a daily bundle each slot sends. */
export const SLOT_POSTS: Record<Slot, string[]> = {
  morning: ["wrap", "stock"],
  midday: ["offering"],
  evening: ["scans", "calls", "buzz"],
  short: ["short"],
  talk: ["talk"],
  weekly: ["week"],
  "whats-new": ["whats-new"],
  monthly: ["track-record"],
};
