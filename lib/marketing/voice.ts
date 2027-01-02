// The voice of the videos: Siddhant, one Indian man, the same in every video. The founder chose him
// by ear. He is made by Maya 2 Native, a free model that runs on GitHub's machine, and no other
// voice stands in for him: without him (on a computer that does not have the model) the timing is
// estimated and the video has captions only.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { soundsHindi } from "./hindi";

/** The language a video speaks. He is the same man in both. */
export type Lang = "en" | "hi";
export type Word = { text: string; start: number; end: number };
export type Spoken = { seconds: number; words: Word[]; wav: string | null };

const SAY: [RegExp, string][] = [
  [/\bBazaardots\b/g, "Bazaar dots"],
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
export function timeWords(text: string, groups: [number, number][], seconds: number, sounds: (text: string) => string[] = spokenWords): Word[] {
  const shown = text.split(/\s+/).filter(Boolean);
  const said = sounds(text).map((s) => s.split(" ").filter(Boolean));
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
  const weight = said.map((s) => s.join(" ").length + (/[.!?।]$/.test(s.join(" ")) ? 5 : /[,;:]$/.test(s.join(" ")) ? 2 : 1));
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
  spokenWords(text).map((w) => w.replace(/\b(\d+)(?:\.(\d+))?/g, (_, whole: string, part?: string) => inWords(Number(whole)) + (part ? ` point ${[...part].map((d) => ONES[Number(d)]).join(" ")}` : "")).replace(/(\p{L})[-–](?=\p{L})/gu, "$1 "));

type Made = { seconds: number; groups: [number, number][]; tries: number; like: number };

/** Runs the voice script. It is given no keys: only where things are. */
function run(job: object, minutes: number): Made[] {
  const { PATH, HOME, TMPDIR, LANG, SYSTEMROOT, MARKETING_VOICE_DIR } = process.env;
  const out = execFileSync(process.env.MARKETING_PYTHON || "python3", ["scripts/marketing/voice.py"], {
    input: JSON.stringify(job), encoding: "utf8", maxBuffer: 1 << 24, timeout: minutes * 60_000, stdio: ["pipe", "pipe", process.env.MARKETING_VOICE_LOG ? "inherit" : "pipe"],
    env: { PATH, HOME, TMPDIR, LANG, SYSTEMROOT, MARKETING_VOICE_DIR, PYTHONWARNINGS: "ignore" } as unknown as NodeJS.ProcessEnv,
  });
  return JSON.parse(out.slice(out.lastIndexOf("\n[") + 1));
}

export const hasVoice = () => !!process.env.MARKETING_VOICE_DIR && fs.existsSync(path.join(process.env.MARKETING_VOICE_DIR, "maya2", "model.safetensors.index.json"));

export function speak(lines: string[], opts: { dir: string; lang?: Lang; log?: (m: string) => void }): Spoken[] {
  const hindi = opts.lang === "hi", sounds = hindi ? soundsHindi : spokenWords;
  if (hasVoice()) {
    try {
      const said = lines.map(hindi ? soundsHindi : aloud);
      const words = said.map((l) => l.map((w) => w.split(" ").filter((x) => /\p{L}/u.test(x))));
      const from = Date.now();
      const made = run({ dir: opts.dir, lang: opts.lang ?? "en", lines: said.map((l, i) => ({ text: l.join(" "), words: words[i].flat() })) }, 30 + 2 * lines.length);
      opts.log?.(`the voice took ${Math.round((Date.now() - from) / 1000)} s; how much of each line was heard back: ${made.map((m) => `${m.like}${m.tries > 1 ? ` (try ${m.tries})` : ""}`).join(", ")}`);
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
      opts.log?.(`no voice, captions only: ${(err.stderr?.trim().split("\n").pop() || err.message).slice(0, 300)}`);
    }
  }
  return lines.map((l) => {
    const seconds = Math.max(1.4, sounds(l).join(" ").length / 14.5);
    return { seconds, words: timeWords(l, [[0.05, seconds - 0.1]], seconds, sounds), wav: null };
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
