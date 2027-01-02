// Makes a video from a list of shots: speaks the lines, lays them out on the beat, draws every
// frame for its exact moment (stage.js), writes the music and the sounds, and hands it all to
// ffmpeg. 1080×1920, or 1920×1080 for a normal video, thirty frames a second.
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { wordmark } from "./brand";
import { DRAWN } from "./drawn";
import { DISCLAIMER_HI, SCREEN } from "./hindi";
import { mixDown, seedOf } from "./sound";
import type { Takes } from "./takes";
import { DISCLAIMER } from "./text";
import { layOut, parseSay, type Over, type Shot, type Timeline } from "./timeline";
import { speak, type Lang } from "./voice";

const FPS = 30;
const UPRIGHT = { width: 1080, height: 1920 };
const WIDE = { width: 1920, height: 1080 };

export type Film = { mp4: string | null; stills: string[]; seconds: number; /** Whether anybody speaks in it. */ voice: boolean; /** The moment, in ms, that makes the best cover: the opening line, all of it on screen. */ cover: number; notes: string[] };

export const ffmpegBin = () => process.env.FFMPEG_PATH || "ffmpeg";
export function hasFfmpeg(): boolean {
  try {
    execFileSync(ffmpegBin(), ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

export const font = (file: string) => `data:font/woff2;base64,${fs.readFileSync(path.join("app/fonts", file)).toString("base64")}`;
const FACES = `@font-face{font-family:Ext;src:url(${font("plex-sans-ext.woff2")});font-weight:400 700}
@font-face{font-family:Deva;src:url(${font("plex-devanagari-600.woff2")});font-weight:600}
@font-face{font-family:Sans;src:url(${font("plex-sans.woff2")});font-weight:400 700}`;

/** Leaves out what the page did not have, so a changed page costs a zoom and not the video. */
export function fit(shots: Shot[], takes: Takes): { shots: Shot[]; notes: string[] } {
  const notes: string[] = [];
  const has = (take: string, mark?: string) => !mark || !!takes.pages[take]?.marks[mark];
  const out = shots.flatMap((s): Shot[] => {
    if (s.show === "cards") {
      const marks = s.marks.filter((m) => has(s.take, m));
      if (marks.length) return [{ ...s, marks }];
      notes.push(`"${plain(s)}": none of ${s.marks.join(", ")} on the page, shown as a page instead`);
      return takes.pages[s.take] ? [{ say: s.say, look: s.look, show: "phone", take: s.take, moves: [{ at: 0.35, to: { y: 700 } }] }] : [];
    }
    if (s.show !== "phone") return [s];
    if (!takes.pages[s.take]) { notes.push(`"${plain(s)}" left out: no picture of ${s.take}`); return []; }
    const view = <T extends { mark?: string } | undefined>(take: string, v: T): T => (v && !has(take, v.mark) ? ({ ...v, mark: undefined, zoom: 1 } as T) : v);
    const tap = s.tap && has(s.take, s.tap.mark) ? s.tap : undefined;
    const then = s.then && takes.pages[s.then.take] ? { ...s.then, view: view(s.then.take, s.then.view) } : undefined;
    // Without the tap there is nothing to lead from one page to the next: show the second.
    if (then && !tap) return [{ say: s.say, look: s.look, show: "phone", take: then.take, from: then.view }];
    const after = then?.take ?? s.take;
    return [{ ...s, tap, then, from: view(s.take, s.from), moves: s.moves?.map((m) => ({ ...m, to: view(tap && m.at > tap.at ? after : s.take, m.to) })), type: s.type?.filter((t) => takes.pages[s.take].typing[t]), ring: has(after, s.ring) ? s.ring : undefined }];
  });
  return { shots: out, notes };
}
const plain = (s: Shot) => parseSay(s.say).text;

export async function openStage(browser: import("playwright").Browser, tl: Timeline, takes: Takes, opts: { date: string; site: string; sound: boolean; lang?: Lang; wide?: boolean; over?: Over; fine: (s: Timeline["scenes"][number]) => string }): Promise<Page> {
  const page = await browser.newPage({ viewport: opts.wide ? WIDE : UPRIGHT, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html lang="${opts.lang ?? "en"}"${opts.wide ? ' class="wide"' : ""}><head><meta charset="utf-8"><style>${FACES}\n${fs.readFileSync("lib/marketing/stage.css", "utf8")}</style></head><body></body></html>`, { timeout: 90_000 });
  // Words are measured as the stage is built, so the letters have to be there first.
  await page.evaluate(() => Promise.all(["700 40px Sans", "700 40px Ext", "600 40px Ext", "600 40px Deva"].map((f) => document.fonts.load(f, "Aa\u20b9\u0915"))));
  const data = { scenes: tl.scenes.map((s) => ({ ...s, fine: opts.fine(s) })), beat: tl.beat, drop: tl.music.drop, last: tl.music.last, takes: takes.pages, date: opts.date, site: opts.site, disclaimer: opts.lang === "hi" ? [DISCLAIMER_HI, DISCLAIMER] : [DISCLAIMER], says: SCREEN[opts.lang ?? "en"], wide: !!opts.wide, over: opts.over ?? {}, drawn: DRAWN, mark: wordmark(), sound: opts.sound };
  await page.addScriptTag({ content: `const D=${JSON.stringify(data)};\n${fs.readFileSync("lib/marketing/stage.js", "utf8")}` });
  await page.evaluate(() => (window as unknown as { ready: Promise<unknown> }).ready);
  return page;
}

export type FilmJob = {
  shots: Shot[]; takes: Takes; date: string; site: string; outDir: string; name: string;
  /** The small print under the disclaimer: where the figures on this shot come from. */
  fine?: (show: Shot["show"], scene: Timeline["scenes"][number]) => string;
  /** What is spoken and written on the screens. */
  lang?: Lang;
  /** A normal video, wider than tall, instead of an upright one. */
  wide?: boolean;
  /** A meter or a clock that runs across the shots. */
  over?: Over;
  log?: (m: string) => void;
};

/** The browser now and then stops answering. Without a limit that would hold up the day's posts for an hour. */
async function within<T>(seconds: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([work, new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`the browser did not answer for ${seconds} seconds`)), seconds * 1000); })]);
  } finally { clearTimeout(timer); }
}

/** Makes the video. Without ffmpeg it saves a still from late in each shot instead. */
export async function makeFilm(job: FilmJob): Promise<Film> {
  const log = job.log ?? (() => {});
  const tmp = path.join(job.outDir, `.film-${job.name}`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const { shots, notes } = fit(job.shots, job.takes);
  const spoken = speak(shots.map((s) => parseSay(s.say).text), { dir: tmp, lang: job.lang, log });
  const tl = layOut(shots, spoken, seedOf(`${job.date}${job.name}`), (take, name) => job.takes.pages[take]?.typing[name]?.frames.length ?? 0, job.over);
  const wav = path.join(tmp, "sound.wav");
  const voice = mixDown({ seconds: tl.seconds, voice: tl.scenes.map((s, i) => ({ wav: spoken[i].wav, at: s.voiceAt })), music: tl.music, cues: tl.cues, file: wav });
  const seconds = Math.round(tl.seconds * 10) / 10;
  const opening = tl.scenes[0], cover = Math.round((opening.at + Math.min(opening.until - 0.25, (opening.words.at(-1)?.end ?? 1) + 0.05)) * 1000);
  const draw = async (): Promise<Film> => {
    const browser = await chromium.launch();
    let stop: () => unknown = () => {};
    try {
      const open = () => within(100, openStage(browser, tl, job.takes, { date: job.date, site: job.site, sound: voice, lang: job.lang, wide: job.wide, over: job.over, fine: (s) => (s.show === "end" ? (voice ? SCREEN[job.lang ?? "en"].voice : "") : job.fine?.(s.show, s) ?? "") }));
      const shoot = (p: Page, t: number) => within(60, p.evaluate((x) => (window as unknown as { seek: (t: number) => void }).seek(x), t).then(() => p.screenshot({ type: "jpeg", quality: 93 })));
      const stills: string[] = [];
      const first = await open();
      for (const [i, s] of tl.scenes.entries()) {
        const file = path.join(job.outDir, `${job.name}-${i + 1}-${s.show}.jpg`);
        fs.writeFileSync(file, await shoot(first, s.at + (s.until - s.at) * 0.8));
        stills.push(file);
      }
      if (!hasFfmpeg()) {
        log("ffmpeg not found: saved stills only (the GitHub workflow has ffmpeg and makes the video)");
        return { mp4: null, stills, seconds, voice, cover, notes };
      }

      const mp4 = path.join(job.outDir, `${job.name}.mp4`);
      // The frames are JPEG (full range); phones expect video range, or every colour turns harsher.
      const colour = ["-vf", "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
      const ff = spawn(ffmpegBin(), ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-i", wav, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100", "-map", "0:v", "-map", "1:a", "-t", String(tl.seconds), "-c:v", "libx264", "-preset", "medium", "-crf", "19", ...colour, "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-movflags", "+faststart", mp4], { stdio: ["pipe", "ignore", "pipe"] });
      stop = () => ff.kill();
      let said = "";
      ff.stderr.on("data", (d) => (said += d));
      // ffmpeg stopping early is reported through its exit code below, not as a broken pipe.
      ff.stdin.on("error", () => {});
      const closed = once(ff, "close");
      const pages = [first, await open(), await open(), await open()];
      const frames = Math.round(tl.seconds * FPS);
      for (let f = 0; f < frames && ff.exitCode === null; f += pages.length) {
        const batch = await Promise.all(pages.slice(0, Math.min(pages.length, frames - f)).map((p, k) => shoot(p, (f + k) / FPS)));
        for (const b of batch) if (!ff.stdin.write(b)) await Promise.race([once(ff.stdin, "drain"), closed]);
      }
      ff.stdin.end();
      const [code] = await closed;
      if (code !== 0) throw new Error(`ffmpeg: ${said.trim().split("\n").pop() ?? `exit ${code}`}`);
      return { mp4, stills, seconds, voice, cover, notes };
    } finally {
      stop();
      await browser.close().catch(() => {});
    }
  };
  try {
    // A second try gets a new browser: the first one may have crashed.
    return await draw().catch((e: Error) => { log(`the first try at drawing failed (${e.message.split("\n")[0]}), once more`); return draw(); });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
