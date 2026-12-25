// The voice of the videos. Two free models that run on GitHub's machine: Chatterbox, which is
// lively, speaks with a voice made by Kokoro; if it stumbles, Kokoro reads the lines itself.
// Without either (on a computer that does not have them) the timing is estimated and the
// video has captions only.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export type Word = { text: string; start: number; end: number };
export type Spoken = { seconds: number; words: Word[]; wav: string | null };

/** Voices tried in turn. The Hindi-trained ones speak English with an Indian accent. */
export const VOICES = ["hf_alpha", "hm_omega"] as const;
export type VoiceName = (typeof VOICES)[number];
/** The lively version of each: half the Indian voice, half a warmer one. No real person's voice is used. */
const BLEND: Record<string, string> = { hf_alpha: "hf_alpha*0.5+af_heart*0.5", hm_omega: "hm_omega*0.5+am_puck*0.5" };
/** What the lively voice is shown once, to learn how it should sound. */
const SAMPLE = "Every company has a story, and most of it is hidden in long reports. I like to look at sales first, then at profit, and then I ask what the managers said on their last call. It takes a minute, and it is quite fun once you begin.";

const SAY: [RegExp, string][] = [
  [/\bStockaar\b/g, "Stock aar"], [/\bBazaardots\b/g, "Bazaar dots"],
  [/\bNSE\b/g, "N S E"], [/\bBSE\b/g, "B S E"], [/\bSEBI\b/g, "Sebby"], [/\bRBI\b/g, "R B I"], [/\bIPO\b/g, "I P O"], [/\bUPI\b/g, "U P I"], [/\bIT\b/g, "I T"], [/\bFMCG\b/g, "F M C G"], [/\bPSU\b/g, "P S U"],
  [/&/g, " and "],
];

/** What the voice says for each word on the screen: "₹1,034 crore" is said "1034 crore rupees". */
export function spokenWords(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  let owed = false;
  return words.map((w, i) => {
    let s = w;
    if (s.startsWith("₹")) {
      s = s.slice(1);
      owed = true;
    }
    const tail = s.match(/[.,!?;:]+$/)?.[0] ?? "";
    s = s.slice(0, s.length - tail.length).replace(/(\d),(?=\d)/g, "$1").replace(/%/g, " percent").replace(/[“”"()]/g, "");
    for (const [re, to] of SAY) s = s.replace(re, to);
    // Rupees come after the whole amount: "1034 crore rupees".
    if (owed && !/^(?:lakh|crore)\b/i.test(words[i + 1] ?? "")) {
      s += s === "1" ? " rupee" : " rupees";
      owed = false;
    }
    return `${s}${tail}`.replace(/\s+/g, " ").trim();
  });
}

/** When each word on the screen is spoken, from the times of the sounds. */
export function timeWords(text: string, groups: [number, number][], seconds: number): Word[] {
  const shown = text.split(/\s+/).filter(Boolean);
  const said = spokenWords(text).map((s) => s.split(" ").filter(Boolean));
  const total = said.reduce((n, s) => n + s.length, 0);
  if (groups.length === total) {
    let g = 0;
    return shown.map((t, i) => {
      const first = groups[g];
      g += Math.max(1, said[i].length);
      return { text: t, start: first[0], end: groups[g - 1][1] };
    });
  }
  // The voice joined or split some words: share the spoken time out by length instead.
  const weight = said.map((s) => s.join(" ").length + (/[.!?]$/.test(s.join(" ")) ? 5 : /[,;:]$/.test(s.join(" ")) ? 2 : 1));
  const from = groups[0]?.[0] ?? 0;
  const span = (groups.at(-1)?.[1] ?? seconds) - from;
  const sum = weight.reduce((a, b) => a + b, 0);
  let at = from;
  return shown.map((t, i) => {
    const start = at;
    at += (span * weight[i]) / sum;
    return { text: t, start, end: at };
  });
}

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** 943000 the Indian way: nine lakh forty three thousand. */
export function inWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "");
  for (const [size, name] of [[1e7, "crore"], [1e5, "lakh"], [1e3, "thousand"], [100, "hundred"]] as const) {
    if (n >= size) return `${inWords(Math.floor(n / size))} ${name}${n % size ? ` ${inWords(n % size)}` : ""}`;
  }
  return String(n);
}

/** Each word on the screen as it sounds, with numbers written out: "₹9,750" is "nine thousand seven hundred fifty rupees". */
export const aloud = (text: string): string[] =>
  // Spelt "Bazaar dots", the lively voice says "bizarre dots".
  spokenWords(text).map((w) => w.replace("Bazaar dots", "Bah zaar dots").replace(/\b(\d+)(?:\.(\d+))?/g, (_, whole: string, part?: string) => inWords(Number(whole)) + (part ? ` point ${[...part].map((d) => ONES[Number(d)]).join(" ")}` : "")).replace(/(\p{L})[-–](?=\p{L})/gu, "$1 "));

/** Runs one of the voice scripts. It is given no keys: only where things are. */
function run(python: string, script: string, job: object, minutes: number): { seconds: number; groups: [number, number][]; tries?: number; like?: number }[] {
  const { PATH, HOME, TMPDIR, LANG, SYSTEMROOT, MARKETING_VOICE_DIR, MARKETING_LIVE_DIR } = process.env;
  const out = execFileSync(python, [script], {
    input: JSON.stringify(job), encoding: "utf8", maxBuffer: 1 << 24, timeout: minutes * 60_000, stdio: ["pipe", "pipe", "pipe"],
    env: { PATH, HOME, TMPDIR, LANG, SYSTEMROOT, MARKETING_VOICE_DIR, MARKETING_LIVE_DIR, PYTHONWARNINGS: "ignore" } as unknown as NodeJS.ProcessEnv,
  });
  return JSON.parse(out.slice(out.lastIndexOf("\n[") + 1));
}

/** The lines in the lively voice, or null when it is not here or did not get them right. */
function speakLively(lines: string[], opts: { voice: string; dir: string; log?: (m: string) => void }): Spoken[] | null {
  const python = process.env.MARKETING_LIVE_PYTHON;
  if (!python || !process.env.MARKETING_LIVE_DIR || !BLEND[opts.voice]) return null;
  try {
    const refs = path.join(opts.dir, "ref");
    fs.mkdirSync(refs, { recursive: true });
    run(process.env.MARKETING_PYTHON || "python3", "scripts/marketing/voice.py", { voice: BLEND[opts.voice], speed: 1.05, dir: refs, lines: [SAMPLE] }, 5);
    const said = lines.map(aloud);
    const words = said.map((l) => l.map((w) => w.split(" ").filter((x) => /\p{L}/u.test(x))));
    const made = run(python, "scripts/marketing/voice_live.py", { ref: path.join(refs, "line-0.wav"), dir: opts.dir, lines: said.map((l, i) => ({ text: l.join(" "), words: words[i].flat() })) }, 15);
    opts.log?.(`lively voice, how much of each line was heard back: ${made.map((m) => `${m.like}${(m.tries ?? 1) > 1 ? ` (try ${m.tries})` : ""}`).join(", ")}`);
    return lines.map((line, i) => {
      let g = 0;
      const shown = line.split(/\s+/).filter(Boolean).map((text, k) => {
        const n = words[i][k].length;
        const first = made[i].groups[Math.min(g, made[i].groups.length - 1)];
        g += n;
        return { text, start: first[0], end: n ? made[i].groups[g - 1][1] : first[0] };
      });
      return { seconds: made[i].seconds, words: shown, wav: path.join(opts.dir, `line-${i}.wav`) };
    });
  } catch (e) {
    const err = e as Error & { stderr?: string };
    opts.log?.(`the lively voice did not work, the plain one speaks: ${(err.stderr?.trim().split("\n").pop() ?? err.message).slice(0, 300)}`);
    return null;
  }
}

export const hasVoice = () => !!process.env.MARKETING_VOICE_DIR && fs.existsSync(path.join(process.env.MARKETING_VOICE_DIR, "voices-v1.0.bin"));

export function speak(lines: string[], opts: { voice: string; dir: string; speed?: number; log?: (m: string) => void }): Spoken[] {
  if (hasVoice()) {
    const lively = speakLively(lines, opts);
    if (lively) return lively;
    try {
      const made = run(process.env.MARKETING_PYTHON || "python3", "scripts/marketing/voice.py", { voice: opts.voice, speed: opts.speed ?? 1.05, dir: opts.dir, lines: lines.map((l) => spokenWords(l).join(" ")) }, 5);
      return lines.map((l, i) => ({ seconds: made[i].seconds, words: timeWords(l, made[i].groups, made[i].seconds), wav: path.join(opts.dir, `line-${i}.wav`) }));
    } catch (e) {
      opts.log?.(`no voice, captions only: ${(e as Error).message.split("\n").slice(-3).join(" ").slice(0, 300)}`);
    }
  }
  return lines.map((l) => {
    const seconds = Math.max(1.4, spokenWords(l).join(" ").length / 14.5);
    return { seconds, words: timeWords(l, [[0.05, seconds - 0.1]], seconds), wav: null };
  });
}

/** One sound track: each line's recording at its place, silence between. 16-bit mono WAV. */
export function mixVoice(parts: { wav: string | null; at: number }[], seconds: number, file: string): boolean {
  const read = parts.filter((p) => p.wav).map((p) => {
    const b = fs.readFileSync(p.wav!);
    return { at: p.at, rate: b.readUInt32LE(24), data: b.subarray(b.indexOf("data", 12, "latin1") + 8) };
  });
  if (!read.length) return false;
  const rate = read[0].rate;
  const pcm = Buffer.alloc(Math.ceil(seconds * rate) * 2);
  for (const r of read) r.data.copy(pcm, Math.round(r.at * rate) * 2, 0, Math.min(r.data.length, pcm.length - Math.round(r.at * rate) * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([head, pcm]));
  return true;
}
