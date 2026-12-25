// The voice of the videos: Kokoro, a free model that runs on GitHub's machine. Without it
// (on a computer that does not have it) the timing is estimated and the video has captions only.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export type Word = { text: string; start: number; end: number };
export type Spoken = { seconds: number; words: Word[]; wav: string | null };

/** Voices tried in turn. The Hindi-trained ones speak English with an Indian accent. */
export const VOICES = ["hf_alpha", "hm_omega"] as const;
export type VoiceName = (typeof VOICES)[number];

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

export const hasVoice = () => !!process.env.MARKETING_VOICE_DIR && fs.existsSync(path.join(process.env.MARKETING_VOICE_DIR, "voices-v1.0.bin"));

export function speak(lines: string[], opts: { voice: string; dir: string; speed?: number; log?: (m: string) => void }): Spoken[] {
  if (hasVoice()) {
    try {
      const out = execFileSync(process.env.MARKETING_PYTHON || "python3", ["scripts/marketing/voice.py"], {
        input: JSON.stringify({ voice: opts.voice, speed: opts.speed ?? 1.05, dir: opts.dir, lines: lines.map((l) => spokenWords(l).join(" ")) }),
        encoding: "utf8", maxBuffer: 1 << 24, timeout: 5 * 60_000, stdio: ["pipe", "pipe", "pipe"],
      });
      const made = JSON.parse(out.slice(out.indexOf("["))) as { seconds: number; groups: [number, number][] }[];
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
