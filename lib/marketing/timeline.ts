// The plan of a video in time: what is on screen, when each word is said, when things tap,
// type and land, and which sound goes with each. Every cut falls on the beat of the music.
// Pure figures, no browser and no files: film.ts draws and records what is decided here.
import type { Cue, Score } from "./sound";
import { tempoFor } from "./sound";
import type { Spoken, Word } from "./voice";

export type Tone = "up" | "down" | null;
/** The flat colour a shot stands on. */
export type Look = "ink" | "paper" | "sun" | "blue" | "mint";
/** Where the camera looks on a page: at a marked part of it, closer or further away. */
export type View = { mark?: string; y?: number; zoom?: number };

/**
 * One shot: a line that is spoken and shown word by word, and a picture that moves with it.
 * *Stars* in the line mark the words that are set on a coloured tile.
 */
export type Shot = { say: string; look?: Look; /** A big moment: the drums stop for a breath before it. */ reveal?: boolean } & (
  /** Big words, and a figure or a sign made of dots. `skip`: leading words the figure already shows. */
  | { show: "title"; big?: { value: number; digits: number; unit: string; tone: Tone }; skip?: number; sign?: string }
  /** A sentence being typed into a big search box. */
  | { show: "ask"; text: string }
  /** A pile of things that builds up, then falls away for `into`. */
  | { show: "wall"; items: string[]; into: string }
  /** The site on a phone. `type` plays the typing recorded in the take; `then` is the page after the tap. */
  | { show: "phone"; take: string; from?: View; moves?: { at: number; to: View }[]; type?: string[]; tap?: { mark: string; at: number }; then?: { take: string; view?: View }; ring?: string }
  /** Parts of the page lifted out and shown large, one with each starred word. */
  | { show: "cards"; take: string; marks: string[] }
  | { show: "versus"; title: string; a: { name: string; value: number }; b: { name: string; value: number }; unit: string }
  /** Large tags, one after the other, over a tick when there are few. `sign`: another sign made of dots, or none when empty. */
  | { show: "tags"; items: string[]; sign?: string }
  /** A figure that counts up. With `of`, it lights that many dots out of `of` (up to 1,000). */
  | { show: "count"; value: number; before?: string; after?: string; digits?: number; under: string; of?: number }
  | { show: "news"; count: number; outlets: string[] }
  | { show: "line"; title: string; points: number[]; from: string; to: string; pct: number }
  | { show: "dots"; up: number; down: number }
  | { show: "bars"; title: string; rows: { name: string; value: number }[] }
  | { show: "coins"; count: number; title: string }
  | { show: "end"; path?: string }
);

/** The words of a line, and which of them are starred. */
export function parseSay(say: string): { text: string; words: { text: string; star: boolean }[] } {
  let on = false;
  const words = say.split(/\s+/).filter(Boolean).map((raw) => {
    const star = on || raw.includes("*");
    for (const c of raw) if (c === "*") on = !on;
    return { text: raw.replace(/\*/g, ""), star };
  });
  return { text: words.map((w) => w.text).join(" "), words };
}
export const plainSay = (say: string) => parseSay(say).text;

/** Times inside a shot, in seconds from its start. */
export type Events = { type?: [number, number][]; tap?: number; cards?: number[]; moves?: number[]; count?: [number, number]; turn?: number; ring?: number; land?: number };
export type Scene = Shot & { at: number; until: number; look: Look; words: (Word & { star: boolean })[]; ev: Events; /** Where its recording goes on the sound track. */ voiceAt: number };
export type Timeline = { scenes: Scene[]; seconds: number; beat: number; music: Score; cues: Cue[] };

/** The least time a picture needs to be understood. */
const LEAST: Record<Shot["show"], number> = { title: 1.7, ask: 2.2, wall: 2.2, phone: 1.9, cards: 1.8, tags: 1.9, versus: 2.4, count: 2, news: 2.2, line: 2.6, dots: 2.2, bars: 2.6, coins: 2.4, end: 3 };
/** The voice starts just after the cut, and the next cut comes just after the last word. */
const LEAD = 0.12;
const TAIL = 0.14;
/** Pictures of the site stand on a colour, figures on ink or paper. */
const WALLS: Look[] = ["sun", "blue", "mint"];
const PAGES: Look[] = ["paper", "ink"];
/** Colours in turn, never the same twice running, and never ink just before the last screen. */
function lookFor(shots: Shot[], i: number, before: Look | undefined, turn: number): Look {
  const { show, look } = shots[i];
  if (look) return look;
  if (i === 0 || show === "end") return "ink";
  const set = show === "phone" || show === "cards" ? WALLS : PAGES;
  const ways = set.map((_, k) => set[(turn + k) % set.length]);
  return ways.find((l) => l !== before && !(l === "ink" && shots[i + 1]?.show === "end")) ?? ways[0];
}

const starts = (words: Scene["words"]) => words.filter((w, i) => w.star && !words[i - 1]?.star).map((w) => w.start);

function events(shot: Shot, words: Scene["words"], len: number, typed: (name: string) => number): Events {
  const stars = starts(words);
  const said = words.at(-1)?.end ?? len;
  if (shot.show === "ask") return { type: [[0.18, Math.min(len * 0.72, 0.18 + [...shot.text].length * 0.055)]] };
  if (shot.show === "wall") return { turn: Math.max(0.9, Math.min(len - 0.8, stars[0] ?? len * 0.55)) };
  if (shot.show === "cards" || shot.show === "tags") {
    const things: string[] = shot.show === "cards" ? shot.marks : shot.items;
    const n = things.length;
    const even = things.map((_, i) => 0.12 + (i * Math.max(0.3, said - 0.5)) / n);
    // The first one is there almost at once, so the screen is never empty.
    return { cards: stars.length >= n && n > 1 ? stars.slice(0, n).map((s, i) => (i ? Math.max(0.05, s - 0.1) : Math.min(0.3, s))) : even };
  }
  if (shot.show === "phone") {
    const tap = shot.tap ? Math.max(0.5, shot.tap.at * len) : undefined;
    const names = shot.type ?? [];
    const until = Math.min(tap !== undefined ? tap - 0.25 : len - 0.3, 0.3 + names.reduce((n, x) => n + typed(x), 0) * 0.085);
    const each = Math.max(0.2, (until - 0.3) / Math.max(1, names.length));
    return { tap, type: names.length ? names.map((_, i): [number, number] => [0.3 + i * each, 0.3 + (i + 0.85) * each]) : undefined, moves: shot.moves?.map((m) => m.at * len), ring: shot.ring ? Math.max(0.35, (stars[0] ?? len * 0.4) - 0.05) : undefined };
  }
  if (shot.show === "count" || shot.show === "versus") return { count: [0.1, Math.max(0.8, Math.min(1.3, len * 0.55))] };
  if (shot.show === "title" && shot.big) return { count: [0, 0.35] };
  if (shot.show === "end") return { land: 0.62 };
  return {};
}

/**
 * Lays the shots out in time. `typed` says how many pictures of typing a take holds, so
 * long texts get more time than short ones.
 */
export function layOut(shots: Shot[], spoken: Spoken[], seed: number, typed: (take: string, name: string) => number = () => 6): Timeline {
  const bpm = tempoFor(seed);
  const beat = 60 / bpm;
  const grid = beat / 2;
  const scenes: Scene[] = [];
  let at = 0;
  const turns = { wall: 0, page: 0 };
  for (const [i, shot] of shots.entries()) {
    const line = parseSay(shot.say);
    const first = spoken[i].words[0]?.start ?? 0;
    const words = spoken[i].words.map((w, k) => ({ text: line.words[k]?.text ?? w.text, star: line.words[k]?.star ?? false, start: w.start - first + LEAD, end: w.end - first + LEAD }));
    const said = words.at(-1)?.end ?? 0;
    // The last picture stays long enough to read the address, and for the last chord to ring out.
    const want = Math.max(LEAST[shot.show], said + (shot.show === "end" ? 1.1 : TAIL));
    const len = Math.ceil(want / grid - 0.02) * grid;
    const kind = shot.show === "phone" || shot.show === "cards" ? "wall" : "page";
    const look = lookFor(shots, i, scenes.at(-1)?.look, i ? turns[kind]++ : 0);
    scenes.push({ ...shot, look, at, until: at + len, words, ev: events(shot, words, len, (n) => (shot.show === "phone" ? typed(shot.take, n) : 0)), voiceAt: at + LEAD - first });
    at += len;
  }
  const seconds = at;
  const last = Math.floor((seconds - 1.25) / beat) * beat;
  return {
    scenes, seconds, beat, cues: cuesFor(scenes),
    music: { seconds, bpm, seed, drop: scenes[1]?.at ?? beat * 4, reveals: scenes.filter((s) => s.reveal).map((s) => s.at), last },
  };
}

/** The sound that goes with everything that moves. */
export function cuesFor(scenes: Scene[]): Cue[] {
  const cues: Cue[] = [{ at: 0, sound: "hit", gain: 0.8 }];
  const add = (at: number, sound: Cue["sound"], gain?: number) => cues.push({ at, sound, gain });
  for (const [i, s] of scenes.entries()) {
    if (i) add(s.at, "whoosh", s.reveal ? 1 : 0.7);
    if (i === 1 || s.reveal) add(s.at, "rise", i === 1 ? 0.9 : 0.6);
    if (s.reveal) add(s.at, "hit", 0.75);
    const ev = s.ev;
    for (const [from, to] of ev.type ?? []) for (let t = from, k = 0; t < to; t += 0.062 + (k++ % 3) * 0.012) add(s.at + t, "key");
    if (ev.tap !== undefined) add(s.at + ev.tap, "tap");
    if (s.show === "phone" && s.then && ev.tap !== undefined) add(s.at + ev.tap + 0.16, "pop", 0.8);
    for (const t of ev.cards ?? []) add(s.at + t, "pop");
    if (s.show === "wall") {
      s.items.forEach((_, k) => k % 2 === 0 && add(s.at + 0.06 + wallAt(k, s.items.length, ev.turn!), "pop", 0.45));
      add(s.at + ev.turn!, "hit", 0.6);
    }
    if (ev.count && s.show !== "title") for (let k = 0; k < 9; k++) add(s.at + ev.count[0] + ((ev.count[1] - ev.count[0]) * k) / 9, "tick");
    if (ev.ring !== undefined) add(s.at + ev.ring, "tick", 1.6);
    if (s.show === "news") s.outlets.slice(0, 4).forEach((_, k) => add(s.at + 0.3 + k * 0.14, "pop", 0.7));
    if (s.show === "bars") s.rows.forEach((_, k) => add(s.at + 0.12 + k * 0.1, "tick", 1.3));
    if (ev.land !== undefined) add(s.at + ev.land, "ding");
  }
  return cues.filter((c) => c.at >= 0).sort((a, b) => a.at - b.at);
}

/** When the k-th thing lands on the pile: quicker and quicker. */
export const wallAt = (k: number, n: number, turn: number) => (turn - 0.35) * (1 - (1 - k / n) ** 1.6);
