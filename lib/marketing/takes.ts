// Photographs our own site for the videos, as a phone shows it: whole pages three times
// sharper than the screen, where each marked part is, and the typing picture by picture.
// Playwright opens only our own pages and never signs in anywhere.
import { chromium, type Browser, type Page } from "playwright";

/** A part of a page, found by its words, its label or its button. */
export type Mark =
  | { text: RegExp; /** Take the whole card around the words. */ card?: boolean; /** Reach down to the end of the part with these words. */ to?: RegExp }
  | { label: string; card?: boolean }
  | { button: string }
  | { css: string };

export type Step =
  | { do: "goto"; path: string }
  /** Types into the field with this label, keeping a picture of the field after every few letters. */
  | { do: "type"; as: string; label: string; text: string }
  /** `maybe`: carries on without the click when the button is not there, for pages whose content changes daily. */
  | { do: "click"; role: "button" | "link"; name: string | RegExp; maybe?: boolean }
  | { do: "wait"; ms: number }
  /** Waits until the address contains this, for steps that move to another page. */
  | { do: "waitUrl"; contains: string }
  /** Takes the picture. `facts` reads figures off the page, so what is said is what is shown. */
  | { do: "take"; as: string; /** Only what is on the screen, for things that open over the page. */ screen?: boolean; /** How far down the picture goes, for parts low on a long page. */ tall?: number; marks?: Record<string, Mark>; facts?: Record<string, RegExp> };

export type Box = { x: number; y: number; w: number; h: number };
export type Take = { image: string; height: number; marks: Record<string, Box>; typing: Record<string, { box: Box; frames: string[] }> };
export type Takes = { pages: Record<string, Take>; facts: Record<string, string>; missing: string[] };

/** The phone the site is shown on. */
export const PHONE = { width: 412, height: 860 };
const TALLEST = 2600;

/** Text the site shows while its market data is still being built. A video of that would advertise a broken page. */
const NOT_READY = /appear here by themselves|Reading a year of prices|being prepared/i;

export async function ensureReady(page: Page) {
  for (let i = 0; i < 20; i++) {
    const text = await page.locator("main").innerText({ timeout: 5000 }).catch(() => "");
    if (text.trim() && !NOT_READY.test(text)) return;
    await page.waitForTimeout(1500);
  }
  throw new Error("the site is still preparing its data, so no video today");
}

const jpeg = (b: Buffer) => `data:image/jpeg;base64,${b.toString("base64")}`;

/** Runs in the page: where a part is, measured from the top of the page. */
function find(m: { text?: string; flags?: string; to?: string; label?: string; button?: string; css?: string; card?: boolean }): Box | null {
  const seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== "hidden"; };
  const words = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim();
  /** The smallest part holding the words. */
  const holding = (re: RegExp) => {
    const all = [...document.querySelectorAll("main *")].filter((e) => !/^(?:SCRIPT|STYLE|OPTION)$/.test(e.tagName) && re.test(words(e)) && seen(e));
    return all.find((e) => !all.some((o) => o !== e && e.contains(o))) ?? null;
  };
  let el: Element | null = null;
  if (m.text) el = holding(new RegExp(m.text, m.flags));
  else if (m.css) el = [...document.querySelectorAll(m.css)].find(seen) ?? null;
  else if (m.button) el = [...document.querySelectorAll("button,a,[role=button]")].find((e) => words(e) === m.button && seen(e)) ?? null;
  else if (m.label) {
    const l = [...document.querySelectorAll("label")].find((e) => words(e).startsWith(m.label!));
    el = (l?.htmlFor ? document.getElementById(l.htmlFor) : l?.querySelector("input,textarea,select")) ?? document.querySelector(`[aria-label="${m.label}"]`);
  }
  if (!el) return null;
  if (m.card) {
    for (let e: Element | null = el; e && e.tagName !== "MAIN"; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (e.getBoundingClientRect().width > innerWidth * 0.55 && parseFloat(s.borderTopLeftRadius) >= 8 && (parseFloat(s.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor))) { el = e; break; }
    }
  }
  const r = el.getBoundingClientRect();
  let [x, y, right, bottom] = [r.left, r.top, r.right, r.bottom];
  const end = m.to ? holding(new RegExp(m.to, m.flags)) : null;
  if (end) { const q = end.getBoundingClientRect(); x = Math.min(x, q.left); y = Math.min(y, q.top); right = Math.max(right, q.right); bottom = Math.max(bottom, q.bottom); }
  // Loose words get some paper around them; a card has its own.
  if (!m.card && m.text) { x -= 12; right += 12; y -= 10; bottom += 10; }
  return { x: Math.max(0, x), y: y + scrollY, w: Math.min(innerWidth, right) - Math.max(0, x), h: bottom - y };
}

const asked = (m: Mark) => ({ ...("text" in m ? { text: m.text.source, flags: m.text.flags, to: m.to?.source, card: m.card } : m) });

async function settle(page: Page) {
  await page.waitForLoadState("load", { timeout: 30_000 }).catch(() => {});
  await ensureReady(page);
  // Walk down once so charts that draw when seen are drawn.
  for (let y = 0; y < TALLEST; y += 500) {
    await page.evaluate((to) => window.scrollTo(0, to), y);
    await page.waitForTimeout(220);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
}

/** Company logos can arrive after the page: without them the picture shows two letters in their place. Waits for those on the screen, up to 12 seconds. */
async function picturesIn(page: Page): Promise<number> {
  let late = 0;
  for (let i = 0; i < 30; i++) {
    late = await page.evaluate((tallest) => [...document.images].filter((x) => { const r = x.getBoundingClientRect(); return !x.complete && r.width > 2 && r.left < innerWidth && r.right > 0 && r.top + scrollY < tallest; }).length, TALLEST);
    if (!late) break;
    await page.waitForTimeout(400);
  }
  return late;
}

/** The bar at the bottom of the screen would land in the middle of a tall picture. */
const hideFloating = (page: Page) => page.evaluate(() => {
  for (const el of document.querySelectorAll<HTMLElement>("body *")) {
    const s = getComputedStyle(el);
    if (s.position === "fixed" && (el.getBoundingClientRect().top > innerHeight / 2 || el.getBoundingClientRect().height < 80)) el.style.visibility = "hidden";
  }
});

export async function photograph(steps: Step[], opts: { baseUrl: string; browser?: Browser }): Promise<Takes> {
  const browser = opts.browser ?? (await chromium.launch());
  const out: Takes = { pages: {}, facts: {}, missing: [] };
  const context = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 3, locale: "en-IN", colorScheme: "light", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  // The tool that runs these scripts names inner functions with a helper the page does not have.
  await context.addInitScript({ content: "globalThis.__name = (f) => f" });
  const page = await context.newPage();
  /** Typing belongs to the picture taken just before it. */
  let last: Take | null = null;
  try {
    for (const step of steps) {
      if (step.do === "goto") {
        const res = await page.goto(new URL(step.path, opts.baseUrl).toString(), { waitUntil: "domcontentloaded", timeout: 60_000 });
        if (res && !res.ok()) throw new Error(`${step.path} answered ${res.status()}`);
        await settle(page);
      } else if (step.do === "wait") await page.waitForTimeout(step.ms);
      else if (step.do === "waitUrl") {
        await page.waitForURL((u) => u.toString().includes(step.contains), { timeout: 45_000 });
        await page.waitForTimeout(800);
        await settle(page);
      } else if (step.do === "click") {
        const click = page.getByRole(step.role, { name: step.name }).first().click({ timeout: step.maybe ? 6000 : 15_000 });
        await (step.maybe ? click.catch(() => { out.missing.push(`the button ${step.name}`); }) : click);
      }
      else if (step.do === "type") {
        const field = page.getByLabel(step.label).first();
        await field.scrollIntoViewIfNeeded();
        await field.click();
        await page.keyboard.press("Control+A");
        await page.keyboard.press("Delete");
        // The whole row, because the button beside the field wakes up as the text arrives.
        const at = await field.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: 0, y: r.top + scrollY - 8, w: innerWidth, h: r.height + 16 }; });
        const row = async () => jpeg(await page.screenshot({ type: "jpeg", quality: 86, fullPage: true, clip: { x: at.x, y: at.y, width: at.w, height: at.h } }));
        const letters = [...step.text];
        const jump = Math.max(1, Math.ceil(letters.length / 22));
        const frames = [await row()];
        for (let i = 0; i < letters.length; i += jump) {
          await page.keyboard.insertText(letters.slice(i, i + jump).join(""));
          frames.push(await row());
        }
        if (last) last.typing[step.as] = { box: at, frames };
        await page.waitForTimeout(300);
      } else {
        await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
        await hideFloating(page);
        const late = await picturesIn(page);
        if (late) out.missing.push(`${step.as}: ${late} pictures that did not load in time`);
        await page.waitForTimeout(500);
        const height = step.screen ? PHONE.height : Math.min(step.tall ?? TALLEST, await page.evaluate(() => document.documentElement.scrollHeight));
        const image = jpeg(await page.screenshot({ type: "jpeg", quality: 84, fullPage: !step.screen, clip: { x: 0, y: 0, width: PHONE.width, height } }));
        last = { image, height, marks: {}, typing: {} };
        for (const [name, m] of Object.entries(step.marks ?? {})) {
          const box = await page.evaluate(find, asked(m));
          if (box && box.y + box.h <= height + 2) last.marks[name] = box;
          else out.missing.push(`${step.as}: ${name}`);
        }
        const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
        for (const [name, re] of Object.entries(step.facts ?? {})) {
          const hit = re.exec(text);
          if (hit) out.facts[name] = (hit[1] ?? hit[0]).trim();
          else out.missing.push(`${step.as}: the figure "${name}"`);
        }
        out.pages[step.as] = last;
      }
    }
    return out;
  } finally {
    await context.close();
    if (!opts.browser) await browser.close();
  }
}
