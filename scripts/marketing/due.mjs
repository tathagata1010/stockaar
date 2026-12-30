// Which posts are due now. GitHub starts scheduled runs hours late and drops many, so the
// workflow wakes every half hour and asks this instead of tying each post to one timer:
// a late start delays a post, and what is done is never done again that day.
//
//   node scripts/marketing/due.mjs --mode post            prints the due slots, space separated
//   node scripts/marketing/due.mjs --mode post --record morning --code 0
//
// Plain Node with no packages, so an idle wake-up ends before anything is installed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;
const MAX_TRIES = 4;
/** What run.mts exits with when the data was not there yet and it is worth trying again. */
export const TRY_AGAIN = 3;

const at = (h, m = 0) => h * 60 + m;
const weekday = (t) => t.dow >= 1 && t.dow <= 5;

/**
 * When each slot may run, in India time. `from` is the time we would like, `to` the last
 * moment it still makes sense: the morning wrap must be out before that day's close.
 * @type {{ slot: string, from: number, to: number, on: (t: { dow: number, dom: number }) => boolean }[]}
 */
export const WINDOWS = [
  { slot: "morning", from: at(7, 30), to: at(15), on: weekday },
  { slot: "midday", from: at(12), to: at(22), on: () => true },
  // As soon as the closing prices are settled: the day's news is worth most while it is news.
  { slot: "short", from: at(16, 25), to: at(23), on: weekday },
  { slot: "evening", from: at(16, 45), to: at(23, 45), on: weekday },
  // When people are on their phones, on a Sunday too.
  { slot: "talk", from: at(19), to: at(23), on: () => true },
  { slot: "weekly", from: at(9, 30), to: at(22), on: (t) => t.dow === 6 },
  { slot: "whats-new", from: at(10, 30), to: at(22), on: (t) => t.dow === 0 },
  { slot: "monthly", from: at(10), to: at(22), on: (t) => t.dom === 1 },
];

/** @param {number} now milliseconds */
export function istNow(now) {
  const d = new Date(now + IST);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), dow: d.getUTCDay(), dom: d.getUTCDate() };
}

/** @typedef {{ slots: Record<string, { tries: number, done: boolean, at: string }> }} State */

const keyOf = (mode, date, slot) => `${mode}:${date}:${slot}`;

/**
 * @param {number} now
 * @param {State} state
 * @param {"post" | "dry"} mode kept apart, so a dry run in the morning does not stop the real post later that day
 * @returns {string[]}
 */
export function dueSlots(now, state, mode) {
  const t = istNow(now);
  return WINDOWS.filter((w) => w.on(t) && t.minutes >= w.from && t.minutes < w.to)
    .filter((w) => {
      const s = state.slots[keyOf(mode, t.date, w.slot)];
      return !s || (!s.done && s.tries < MAX_TRIES);
    })
    .map((w) => w.slot);
}

/**
 * @param {number} now
 * @param {State} state
 * @param {"post" | "dry"} mode
 * @param {string} slot
 * @param {number} code run.mts's exit code: 0 done, anything else is tried again up to four times
 * @returns {State}
 */
export function record(now, state, mode, slot, code) {
  const key = keyOf(mode, istNow(now).date, slot);
  const cutoff = istNow(now - 10 * DAY).date;
  const kept = Object.fromEntries(Object.entries(state.slots).filter(([k]) => k.split(":")[1] >= cutoff));
  return { slots: { ...kept, [key]: { tries: (state.slots[key]?.tries ?? 0) + 1, done: code === 0, at: new Date(now).toISOString() } } };
}

function main() {
  const arg = (name) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const mode = arg("mode") === "post" ? "post" : "dry";
  const file = path.join(arg("out") ?? "marketing-out", "slots.json");
  const now = arg("now") ? Date.parse(arg("now")) : Date.now();
  let state = null;
  try {
    state = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {}
  const save = (s) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(s, null, 2));
  };

  if (arg("record")) return save(record(now, state?.slots ? state : { slots: {} }, mode, arg("record"), Number(arg("code") ?? 0)));

  // No memory at all: it was never written, or GitHub dropped it. We cannot tell what already
  // went out, so real posting skips what is due now rather than risk sending it twice.
  if (!state?.slots) {
    let fresh = { slots: {} };
    const due = dueSlots(now, fresh, mode);
    if (mode === "post") {
      for (const s of due) fresh = record(now, fresh, mode, s, 0);
      save(fresh);
      if (due.length) console.error(`No record of earlier posts, so ${due.join(", ")} will not be sent today.`);
      return;
    }
    if (due.length) console.log(due.join(" "));
    return;
  }
  const due = dueSlots(now, state, mode);
  if (due.length) console.log(due.join(" "));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
