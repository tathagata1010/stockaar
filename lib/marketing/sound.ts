// The sound of the videos. The music is written here note by note, so it is ours: nobody can
// claim it, it costs nothing, and its beat is known exactly, which lets every cut land on it.
// Marimba, claps, a soft kick and a round bass, with small sounds for taps, typing and cuts.
// The voice sits on top; the music steps back whenever someone speaks.
import fs from "node:fs";

export const RATE = 44_100;
export type Sound = "whoosh" | "pop" | "key" | "tap" | "tick" | "rise" | "hit" | "ding";
export type Cue = { at: number; sound: Sound; gain?: number };
export type Track = { l: Float32Array; r: Float32Array };

const TAU = Math.PI * 2;
const blank = (seconds: number): Track => ({ l: new Float32Array(Math.ceil(seconds * RATE)), r: new Float32Array(Math.ceil(seconds * RATE)) });
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Random numbers that come out the same for the same day, so a video made twice sounds the same. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
export const seedOf = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)!) >>> 0, 7);

/** Adds a sound that `f` describes second by second. `pan` runs from −1 (left) to 1 (right). */
function put(t: Track, at: number, len: number, gain: number, pan: number, f: (s: number) => number) {
  const from = Math.round(at * RATE);
  const n = Math.round(len * RATE);
  const left = Math.cos(((pan + 1) * Math.PI) / 4) * gain;
  const right = Math.sin(((pan + 1) * Math.PI) / 4) * gain;
  for (let i = Math.max(0, -from); i < n && from + i < t.l.length; i++) {
    // The last few milliseconds fade, so nothing ends in a click.
    const v = f(i / RATE) * Math.min(1, (n - i) / 220);
    t.l[from + i] += v * left;
    t.r[from + i] += v * right;
  }
}

/** A filter that lets one band through; `at` may move while it runs. */
function band() {
  let low = 0;
  let mid = 0;
  return (x: number, freq: number, q: number) => {
    const f = 2 * Math.sin((Math.PI * Math.min(freq, RATE / 6.5)) / RATE);
    low += f * mid;
    const high = x - low - q * mid;
    mid += f * high;
    return { low, mid, high };
  };
}

// --- instruments ---

function marimba(t: Track, at: number, midi: number, gain: number, pan: number, rnd: () => number) {
  const f = hz(midi);
  const long = 0.42 * (330 / f) ** 0.5;
  let felt = 0;
  put(t, at, long * 4, gain, pan, (s) => {
    // The knock of the soft mallet on wood, then the bar ringing nearly purely.
    felt += (rnd() * 2 - 1 - felt) * 0.09;
    return Math.min(1, s / 0.003) * (Math.sin(TAU * f * s) * Math.exp(-s / long) + 0.17 * Math.sin(TAU * f * 3.93 * s) * Math.exp(-s / (long * 0.16)) + 1.1 * felt * Math.exp(-s / 0.012));
  });
}

/** A warm electric piano: one wave bending another, brighter at the start of each note. */
function keys(t: Track, at: number, midi: number, len: number, gain: number, pan: number) {
  const f = hz(midi);
  put(t, at, len + 0.25, gain, pan, (s) => {
    const shape = Math.min(1, s / 0.006) * Math.exp(-s / 0.7) * (s < len ? 1 : Math.exp(-(s - len) / 0.06));
    return shape * (Math.sin(TAU * f * s + 0.9 * Math.exp(-s / 0.16) * Math.sin(TAU * f * s)) + 0.12 * Math.sin(TAU * f * 1.003 * s));
  });
}

/** A quiet bed of long notes, so the gaps between the short ones do not sound empty. */
function pad(t: Track, at: number, midi: number, len: number, gain: number, pan: number) {
  const f = hz(midi);
  put(t, at, len, gain, pan, (s) => Math.min(1, s / 0.35, (len - s) / 0.35) * (Math.sin(TAU * f * s) + 0.5 * Math.sin(TAU * f * 1.0035 * s + 1) + 0.16 * Math.sin(TAU * f * 2 * s)));
}

/** A plucked string: a short burst of noise going round a loop, a little duller each time. */
function pluck(t: Track, at: number, midi: number, gain: number, pan: number, rnd: () => number) {
  const loop = new Float32Array(Math.max(2, Math.round(RATE / hz(midi)))).map(() => rnd() * 2 - 1);
  for (let k = 0; k < 3; k++) for (let i = 1; i < loop.length; i++) loop[i] = (loop[i] + loop[i - 1]) / 2;
  let i = 0;
  put(t, at, 0.9, gain, pan, (s) => {
    const next = (i + 1) % loop.length;
    const v = loop[i];
    loop[i] = 0.4985 * (loop[i] + loop[next]);
    i = next;
    return v * Math.exp(-s / 0.35);
  });
}

function bass(t: Track, at: number, midi: number, len: number, gain: number) {
  const f = hz(midi);
  put(t, at, len + 0.08, gain, 0, (s) => {
    const shape = Math.min(1, s / 0.006) * (s < len ? 1 : Math.max(0, 1 - (s - len) / 0.08)) * (0.72 + 0.28 * Math.exp(-s / 0.09));
    // The overtones are what a phone's small speaker can play.
    return shape * (Math.sin(TAU * f * s) + 0.34 * Math.sin(TAU * 2 * f * s) + 0.1 * Math.sin(TAU * 3 * f * s)) * 0.85;
  });
}

function kick(t: Track, at: number, gain: number) {
  put(t, at, 0.34, gain, 0, (s) => Math.sin(TAU * (48 * s + 5.2 * (1 - Math.exp(-s / 0.028)))) * Math.exp(-s / 0.11) + 0.25 * Math.sin(TAU * 1800 * s) * Math.exp(-s / 0.003));
}

function clap(t: Track, at: number, gain: number, rnd: () => number) {
  const b = band();
  put(t, at, 0.24, gain, 0.08, (s) => {
    const bursts = s < 0.03 ? Math.exp(-(s % 0.01) / 0.004) : Math.exp(-(s - 0.03) / 0.055);
    return b(rnd() * 2 - 1, 1500, 0.7).mid * bursts * 1.6;
  });
}

function shaker(t: Track, at: number, gain: number, pan: number, rnd: () => number) {
  const b = band();
  put(t, at, 0.07, gain, pan, (s) => b(rnd() * 2 - 1, 6200, 0.9).high * Math.sin(Math.PI * Math.min(1, s / 0.06)) ** 2);
}

/** The room: four echoes of different lengths feeding themselves, then two that smear. */
function room(dry: Track, wet: number): Track {
  const out: Track = { l: new Float32Array(dry.l.length), r: new Float32Array(dry.r.length) };
  for (const [from, to, spread] of [[dry.l, out.l, 0], [dry.r, out.r, 23]] as const) {
    const combs = [1557, 1617, 1491, 1422].map((n) => ({ buf: new Float32Array(n + spread), i: 0, dull: 0 }));
    const smear = [225, 556].map((n) => ({ buf: new Float32Array(n + spread), i: 0 }));
    for (let i = 0; i < from.length; i++) {
      let v = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.dull = y * 0.72 + c.dull * 0.28;
        c.buf[c.i] = from[i] * 0.25 + c.dull * 0.78;
        c.i = (c.i + 1) % c.buf.length;
        v += y;
      }
      for (const a of smear) {
        const y = a.buf[a.i];
        a.buf[a.i] = v + y * 0.5;
        v = y - v * 0.5;
        a.i = (a.i + 1) % a.buf.length;
      }
      to[i] = v * wet;
    }
  }
  return out;
}

// --- the tune ---

/** Chords as steps above the key note. All bright, all four bars long. */
const TUNES = [
  [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
  [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]],
  [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]],
  [[5, 9, 12], [7, 11, 14], [4, 7, 11], [9, 12, 16]],
];
/** Sixteen steps a bar; a number is which chord note to play, −1 is a rest. */
const RIFFS = [
  [0, -1, 2, -1, 3, -1, 2, 4, -1, 2, -1, 3, 1, -1, 2, -1],
  [3, -1, -1, 2, -1, 1, 2, -1, 4, -1, 3, -1, 2, -1, 1, 2],
  [0, 2, -1, 3, -1, 2, -1, 4, 3, -1, 2, -1, 1, 2, -1, -1],
];
const BASS = [[0, 6, 10], [0, 3, 6, 10, 14], [0, 6, 8, 14]];

export const TEMPOS = [108, 112, 116] as const;
/** The day's tempo. Cuts are made to it, so it is decided before the picture. */
export const tempoFor = (seed: number) => TEMPOS[seed % TEMPOS.length];

export type Score = { seconds: number; bpm: number; seed: number; /** When the drums come in. */ drop: number; /** Big moments: the drums hold their breath just before each. */ reveals?: number[]; /** When the last chord lands. */ last: number };

export function compose(o: Score): Track {
  const rnd = dice(o.seed);
  const step = 60 / o.bpm / 4;
  const key = 57 + [0, 2, 3, 5, 7][Math.floor(rnd() * 5)];
  const chords = TUNES[Math.floor(rnd() * TUNES.length)];
  const riff = RIFFS[Math.floor(rnd() * RIFFS.length)];
  const line = BASS[Math.floor(rnd() * BASS.length)];
  const tuned = blank(o.seconds);
  const low = blank(o.seconds);
  const drums = blank(o.seconds);
  const kicks: number[] = [];
  const held = (at: number) => (o.reveals ?? []).some((r) => at >= r - step * 3.5 && at < r - 0.01);
  const notesOf = (bar: number) => {
    const c = chords[bar % chords.length];
    return [c[0], c[1], c[2], c[0] + 12, c[1] + 12].map((n) => n + key);
  };
  for (let k = 0; k * step < o.last - 0.01; k++) {
    // A light swing: every second sixteenth comes a touch late.
    const at = k * step + (k % 2 ? step * 0.1 : 0);
    const s = k % 16;
    const bar = Math.floor(k / 16);
    const notes = notesOf(bar);
    const full = at >= o.drop - 0.01;
    const soft = 0.86 + rnd() * 0.14;
    if (riff[s] >= 0) marimba(tuned, at, notes[riff[s]] + 5 > 76 ? notes[riff[s]] : notes[riff[s]] + (riff[s] > 2 ? 0 : 12), (s % 4 === 0 ? 0.32 : 0.23) * soft * (full ? 1 : 1.15), s % 2 ? 0.35 : -0.3, rnd);
    if (s === 0) notes.slice(0, 3).forEach((n, i) => pad(tuned, at, n, step * 16, 0.05, (i - 1) * 0.7));
    if (held(at)) continue;
    if (full) {
      if (s % 4 === 0) { kick(drums, at, 0.72); kicks.push(at); }
      if (s === 4 || s === 12) clap(drums, at, 0.34, rnd);
      if (s % 2 === 0) shaker(drums, at, s % 4 === 2 ? 0.15 : 0.08, 0.3, rnd);
      if (line.includes(s)) bass(low, at, notes[0] - 24 + (s === 14 ? 12 : 0), step * (s === 0 ? 3.4 : 1.7), 0.27);
      if (s === 3 || s === 6 || s === 11 || s === 14) for (const [i, n] of notes.slice(0, 3).entries()) keys(tuned, at, n, step * 1.4, s === 6 || s === 14 ? 0.12 : 0.085, (i - 1) * 0.5);
      if (s === 10) pluck(tuned, at, notes[4], 0.13, 0.5, rnd);
    } else {
      if (s % 8 === 4) clap(drums, at, 0.16, rnd);
      if (s === 0) { kick(drums, at, 0.5); kicks.push(at); }
      if (s === 0) bass(low, at, notes[0] - 24, step * 7, 0.2);
    }
  }
  // One last chord that rings out.
  const home = [0, 4, 7, 12, 16].map((n) => n + key);
  home.forEach((n, i) => { marimba(tuned, o.last + i * 0.018, n + 12, 0.2, (i - 2) * 0.3, rnd); keys(tuned, o.last + i * 0.012, n, 1.4, 0.14, (2 - i) * 0.3); });
  bass(low, o.last, key - 24, 0.9, 0.3);
  kick(drums, o.last, 0.8);
  clap(drums, o.last, 0.3, rnd);

  const echo = room(tuned, 0.3);
  const out = blank(o.seconds);
  let next = 0;
  let since = 9;
  for (let i = 0; i < out.l.length; i++) {
    if (next < kicks.length && i >= kicks[next] * RATE) { since = 0; next++; }
    // Everything but the drums dips with each kick, which is what makes it bounce.
    const dip = 1 - 0.38 * Math.exp(-since / 0.09);
    since += 1 / RATE;
    const end = Math.min(1, (out.l.length - i) / (RATE * 0.35));
    out.l[i] = ((tuned.l[i] + echo.l[i] + low.l[i]) * dip + drums.l[i]) * end;
    out.r[i] = ((tuned.r[i] + echo.r[i] + low.r[i]) * dip + drums.r[i]) * end;
  }
  return out;
}

export function effects(cues: Cue[], seconds: number, seed = 1): Track {
  const t = blank(seconds);
  const rnd = dice(seed);
  for (const { at, sound, gain = 1 } of cues) {
    const b = band();
    if (sound === "whoosh") {
      let place = -0.7;
      const len = 0.42;
      // Loudest as the picture changes, a little after halfway.
      for (const side of [-1, 1]) { const f = band(); put(t, at - len * 0.55, len, 0.3 * gain, side * 0.8, (s) => { place = (s / len) * 2 - 1; return f(rnd() * 2 - 1, 500 + 4200 * (s / len) ** 1.5, 0.55).mid * Math.sin(Math.PI * (s / len)) ** 2 * (0.6 + 0.4 * side * place); }); }
    } else if (sound === "pop") put(t, at, 0.09, 0.3 * gain, rnd() * 0.5 - 0.25, (s) => Math.sin(TAU * (380 * s + 4200 * s * s)) * Math.min(1, s / 0.002) * Math.exp(-s / 0.022));
    else if (sound === "key") { const f = 2100 + rnd() * 900; put(t, at, 0.03, 0.1 * gain, rnd() * 0.4 - 0.2, (s) => (b(rnd() * 2 - 1, f, 0.35).mid + 0.4 * Math.sin(TAU * 240 * s)) * Math.exp(-s / 0.006)); }
    else if (sound === "tap") put(t, at, 0.1, 0.32 * gain, 0, (s) => Math.sin(TAU * (150 * s + 2 * (1 - Math.exp(-s / 0.01)))) * Math.exp(-s / 0.028) + 0.35 * b(rnd() * 2 - 1, 3200, 0.5).mid * Math.exp(-s / 0.005));
    else if (sound === "tick") put(t, at, 0.03, 0.12 * gain, 0.15, (s) => Math.sin(TAU * 1900 * s) * Math.exp(-s / 0.007));
    else if (sound === "rise") { const len = 0.9; put(t, at - len, len, 0.2 * gain, 0, (s) => { const p = s / len; return (b(rnd() * 2 - 1, 700 + 5200 * p * p, 0.5).mid + 0.18 * Math.sin(TAU * (220 * s + 160 * s * s))) * p * p; }); }
    else if (sound === "hit") put(t, at, 0.9, 0.55 * gain, 0, (s) => Math.sin(TAU * (44 * s + 3.2 * (1 - Math.exp(-s / 0.05)))) * Math.exp(-s / 0.24) + 0.22 * b(rnd() * 2 - 1, 2400, 0.8).mid * Math.exp(-s / 0.07));
    else for (const [i, n] of [88, 95].entries()) put(t, at + i * 0.075, 1.1, 0.13 * gain, i ? 0.3 : -0.3, (s) => (Math.sin(TAU * hz(n) * s) + 0.3 * Math.sin(TAU * 2.76 * hz(n) * s) * Math.exp(-s / 0.08)) * Math.min(1, s / 0.002) * Math.exp(-s / 0.3));
  }
  return t;
}

// --- the voice, and everything together ---

/** One recording as numbers between −1 and 1, at our rate. 16-bit mono WAV in. */
export function readVoice(file: string): Float32Array {
  const b = fs.readFileSync(file);
  const rate = b.readUInt32LE(24);
  const at = b.indexOf("data", 12, "latin1") + 8;
  const n = Math.floor((b.length - at) / 2);
  const out = new Float32Array(Math.floor((n * RATE) / rate));
  const sample = (i: number) => (i < 0 || i >= n ? 0 : b.readInt16LE(at + i * 2) / 32768);
  // Joined with a curve through four points: straight lines would add a hiss.
  for (let i = 0; i < out.length; i++) {
    const x = (i * rate) / RATE;
    const k = Math.floor(x);
    const f = x - k;
    const [p, q, r, s] = [sample(k - 1), sample(k), sample(k + 1), sample(k + 2)];
    out[i] = q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p)));
  }
  return out;
}

/** Radio treatment: rumble out, a little more bite, and loud and quiet words brought together. */
export function polish(v: Float32Array): Float32Array {
  const out = new Float32Array(v.length);
  let was = 0;
  let clean = 0;
  // A bell boost of about 3 dB at 3.4 kHz, where consonants live.
  const w = (TAU * 3400) / RATE;
  const a = 10 ** (3 / 40);
  const alpha = Math.sin(w) / 1.8;
  const [b0, b1, b2, a0, a1, a2] = [1 + alpha * a, -2 * Math.cos(w), 1 - alpha * a, 1 + alpha / a, -2 * Math.cos(w), 1 - alpha / a];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < v.length; i++) {
    clean = 0.988 * (clean + v[i] - was);
    was = v[i];
    const y = (b0 * clean + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    [x2, x1, y2, y1] = [x1, clean, y1, y];
    out[i] = y;
  }
  let level = 0;
  let loud = 0;
  let count = 0;
  for (let i = 0; i < out.length; i++) {
    const now = Math.abs(out[i]);
    level += (now - level) * (now > level ? 0.004 : 0.0003);
    const over = level / 0.09;
    out[i] *= over > 1 ? over ** -0.55 : 1;
    if (Math.abs(out[i]) > 0.01) { loud += out[i] ** 2; count++; }
  }
  const gain = count ? 0.17 / Math.sqrt(loud / count) : 1;
  return out.map((x) => Math.tanh(x * gain * 1.15) / 1.02);
}

const wavOf = (t: Track): Buffer => {
  const n = t.l.length;
  const b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  const cut = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < n; i++) { b.writeInt16LE(cut(t.l[i]), 44 + i * 4); b.writeInt16LE(cut(t.r[i]), 46 + i * 4); }
  return b;
};

/** How loud the music is under a voice, and between lines. */
const UNDER = 0.23;
const ALONE = 0.55;

/** Voice, music and effects in one stereo WAV. Says whether anybody speaks in it. */
export function mixDown(o: { seconds: number; voice: { wav: string | null; at: number }[]; music: Score; cues: Cue[]; file: string }): boolean {
  const music = compose(o.music);
  const fx = effects(o.cues, o.seconds, o.music.seed);
  const speech = new Float32Array(music.l.length);
  let spoken = false;
  for (const v of o.voice) {
    if (!v.wav) continue;
    spoken = true;
    const s = polish(readVoice(v.wav));
    const from = Math.round(v.at * RATE);
    for (let i = 0; i < s.length && from + i < speech.length; i++) speech[from + i] += s[i];
  }
  let near = 0;
  let duck = 0;
  // The music starts stepping back just before a word, not after it.
  const ahead = Math.round(0.05 * RATE);
  for (let i = 0; i < speech.length; i++) {
    const v = Math.abs(speech[i + ahead] ?? 0);
    near += (v - near) * (v > near ? 0.01 : 0.00006);
    const goal = Math.min(1, near / 0.05);
    duck += (goal - duck) * (goal > duck ? 0.0012 : 0.00012);
    const m = ALONE - (ALONE - UNDER) * duck;
    const mix = (x: number, f: number) => Math.tanh((x * m + f * 0.62 + speech[i]) * 0.95);
    music.l[i] = mix(music.l[i], fx.l[i]);
    music.r[i] = mix(music.r[i], fx.r[i]);
  }
  fs.writeFileSync(o.file, wavOf(music));
  return spoken;
}
