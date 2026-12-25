// Records a short phone-shaped video of someone using one feature on the live
// site: an opening screen, the steps (typing a search, filling a calculator,
// scrolling), and a closing card with the disclaimer. Playwright drives only our
// own pages; it never signs in anywhere. The browser records WebM; with ffmpeg on
// the machine (GitHub's runners have it) it is also converted to MP4, which
// Instagram and most networks expect.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { font } from "./film";
import type { DemoStep, Offering } from "./offerings";
import { DISCLAIMER } from "./text";

export type DemoVideo = { webm: string; mp4: string | null; seconds: number };

export const ffmpegBin = () => process.env.FFMPEG_PATH || "ffmpeg";
export function hasFfmpeg(): boolean {
  try {
    execFileSync(ffmpegBin(), ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function scrollGently(page: Page, px: number) {
  const step = 40;
  for (let done = 0; done < px; done += step) {
    await page.mouse.wheel(0, step);
    await page.waitForTimeout(28);
  }
}

/** Text the site shows while its market data is still being built. A video of that would advertise a broken page. */
const NOT_READY = /appear here by themselves|Reading a year of prices|being prepared/i;

export async function ensureReady(page: Page) {
  for (let i = 0; i < 20; i++) {
    const text = await page.locator("main").innerText({ timeout: 5000 }).catch(() => "");
    if (!NOT_READY.test(text)) return;
    await page.waitForTimeout(1500);
  }
  throw new Error("the site is still preparing its data, so no video today");
}

async function runStep(page: Page, step: DemoStep, base: string) {
  switch (step.do) {
    case "goto":
      await page.goto(new URL(step.path, base).toString(), { waitUntil: "domcontentloaded", timeout: 60_000 });
      await page.waitForLoadState("load", { timeout: 30_000 }).catch(() => {});
      await page.waitForTimeout(1200);
      await ensureReady(page);
      return;
    case "type": {
      const field = page.getByLabel(step.label).first();
      await field.click();
      await field.pressSequentially(step.text, { delay: 65 });
      await page.waitForTimeout(500);
      return;
    }
    case "fill": {
      const field = page.getByLabel(step.label).first();
      await field.scrollIntoViewIfNeeded();
      await field.click();
      await page.keyboard.press("Control+A");
      await field.pressSequentially(step.value, { delay: 140 });
      await page.waitForTimeout(600);
      return;
    }
    case "click":
      await page.getByRole(step.role, { name: step.name }).first().click();
      return;
    case "press":
      await page.keyboard.press(step.key);
      return;
    case "wait":
      await page.waitForTimeout(step.ms);
      return;
    case "scroll":
      await scrollGently(page, step.px);
      return;
    case "waitUrl":
      await page.waitForURL((u) => u.toString().includes(step.contains), { timeout: 45_000 });
      await page.waitForLoadState("load", { timeout: 30_000 }).catch(() => {});
      await ensureReady(page);
      return;
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The first and last screen, in the look of the daily short. Drawn by the browser, which joins
 * Hindi letters correctly; the tool that draws the post's pictures does not.
 */
export function screenHtml(o: Offering, which: "start" | "end", site: string): string {
  const typed = o.demo.find((s) => s.do === "type");
  const big = which === "start" ? o.hook : "Free, and no login needed";
  const small = which === "start" ? (typed?.do === "type" ? `“${typed.text}”` : "") : `${site}${o.path}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face{font-family:Ext;src:url(${font("plex-sans-ext.woff2")});font-weight:400 700}
@font-face{font-family:Deva;src:url(${font("plex-devanagari-600.woff2")});font-weight:600}
@font-face{font-family:Sans;src:url(${font("plex-sans.woff2")});font-weight:400 700}
*{box-sizing:border-box;margin:0}
body{width:540px;height:960px;overflow:hidden;background:#182642;color:#fff;font-family:Ext,Deva,Sans,sans-serif;padding:75px 48px 0 40px}
.brand{font-size:23px;font-weight:700}.brand i{font-style:normal;color:#e08c00}
.big{margin-top:150px;font-size:56px;line-height:1.1;font-weight:700;letter-spacing:-1.4px}
.small{margin-top:34px;font-size:27px;line-height:1.45;font-weight:600;color:#ffc46b;overflow-wrap:anywhere}
.foot{position:absolute;left:40px;right:40px;top:765px;font-size:13.5px;color:#b9c1d0}
</style></head><body><div class="brand">stoc<i>क</i>aar</div><div class="big">${esc(big)}</div><div class="small">${esc(small)}</div><div class="foot">${esc(DISCLAIMER)}</div></body></html>`;
}

export async function recordDemo(o: Offering, opts: { baseUrl: string; site: string; outDir: string; log?: (msg: string) => void }): Promise<DemoVideo> {
  const log = opts.log ?? (() => {});
  const tmp = path.join(opts.outDir, `.video-${o.id}`);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const browser = await chromium.launch();
  // The site's phone layout at 540×960. The browser records at that size; ffmpeg scales it to 1080×1920.
  const context = await browser.newContext({ viewport: { width: 540, height: 960 }, recordVideo: { dir: tmp, size: { width: 540, height: 960 } }, locale: "en-IN", colorScheme: "light" });
  const page = await context.newPage();
  const show = async (which: "start" | "end", ms: number) => {
    await page.setContent(screenHtml(o, which, opts.site));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(ms);
  };
  const started = Date.now();
  let failed: Error | null = null;
  try {
    await show("start", 2600);
    for (const step of o.demo) await runStep(page, step, opts.baseUrl);
    await show("end", 3200);
  } catch (e) {
    failed = e as Error;
  }
  const video = page.video();
  await context.close();
  await browser.close();
  if (failed) throw new Error(`demo "${o.id}" stopped: ${failed.message.split("\n")[0]}`);
  const raw = await video?.path();
  if (!raw || !fs.existsSync(raw)) throw new Error("the browser saved no video");
  const webm = path.join(opts.outDir, `demo-${o.id}.webm`);
  fs.renameSync(raw, webm);
  fs.rmSync(tmp, { recursive: true, force: true });
  const seconds = Math.round((Date.now() - started) / 1000);

  let mp4: string | null = null;
  if (hasFfmpeg()) {
    mp4 = path.join(opts.outDir, `demo-${o.id}.mp4`);
    // H.264 with a silent sound track: what Instagram Reels and YouTube Shorts accept everywhere.
    execFileSync(ffmpegBin(), ["-y", "-loglevel", "error", "-i", webm, "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-shortest", "-vf", "scale=1080:1920:flags=lanczos", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-movflags", "+faststart", mp4]);
    log(`converted to ${path.basename(mp4)}`);
  } else log("ffmpeg not found: kept the WebM only (the GitHub workflow installs ffmpeg and makes an MP4)");
  return { webm, mp4, seconds };
}
