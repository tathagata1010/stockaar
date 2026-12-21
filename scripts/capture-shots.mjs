import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "shots");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const HEADLESS = process.env.HEADED !== "1";

fs.mkdirSync(OUT, { recursive: true });

async function shootSection(page, file, selector, padding = 24) {
  const el = page.locator(selector).first();
  await el.waitFor({ state: "visible", timeout: 15000 });
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  const box = await el.boundingBox();
  if (!box) throw new Error(`No bounding box for ${selector}`);
  await page.screenshot({
    path: path.join(OUT, file),
    clip: {
      x: Math.max(0, box.x - padding),
      y: Math.max(0, box.y - padding),
      width: Math.min(1280, box.width + padding * 2),
      height: box.height + padding * 2,
    },
  });
  console.log(`  ✓ ${file}`);
}

async function shootViewport(page, file) {
  await page.screenshot({ path: path.join(OUT, file), fullPage: false });
  console.log(`  ✓ ${file}`);
}

(async () => {
  console.log(`📸 Capturing shots → ${OUT}`);
  console.log(`   base: ${BASE}  headless: ${HEADLESS}\n`);

  const browser = await chromium.launch({ headless: HEADLESS });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
  });
  const page = await context.newPage();

  // ── 1. Hero: Scorecard radar (sticky price rail stays on left) ──
  console.log("[1/5] /stock/RELIANCE — hero (Scorecard + sticky price rail)");
  await page.goto(`${BASE}/stock/RELIANCE`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(3500);
  await page.evaluate(() => {
    const el = document.getElementById("scorecard");
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 120;
      window.scrollTo({ top, behavior: "instant" });
    }
  });
  await page.waitForTimeout(1500);
  await shootViewport(page, "01-stock-hero.png");

  // ── 2. Shareholding ──
  console.log("[2/5] /stock/RELIANCE — shareholding");
  await shootSection(page, "02-shareholding.png", "#shareholding");

  // ── 3. Analyst donut (solo — best shot) ──
  console.log("[3/5] /stock/RELIANCE — analyst donut");
  await shootSection(page, "03-analyst.png", "#analyst");

  // ── 3b. Returns bars (solo) ──
  console.log("[3b/5] /stock/RELIANCE — performance returns");
  await shootSection(page, "03b-returns.png", "#performance");

  // ── 3c. Scorecard section (solo, clean) ──
  console.log("[3c/5] /stock/RELIANCE — scorecard solo");
  await shootSection(page, "06-scorecard.png", "#scorecard");

  // ── 3d. Peer comparison ──
  console.log("[3d/5] /stock/RELIANCE — peer comparison");
  await shootSection(page, "07-peers.png", "#peers");

  // ── 4. Guidance page ──
  console.log("[4/5] /guidance");
  await page.goto(`${BASE}/guidance`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(4000);
  await shootViewport(page, "04-guidance.png");

  // ── 5. Dashboard streak + ticker (header top) ──
  console.log("[5/5] /dashboard");
  await context.addInitScript(() => {
    try {
      const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      localStorage.setItem("sb:lastVisitIST", yest);
      localStorage.setItem("sb:streak", "3");
    } catch {}
  });
  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(OUT, "05-dashboard.png"),
    clip: { x: 0, y: 0, width: 1280, height: 720 },
  });
  console.log("  ✓ 05-dashboard.png");

  // ── 6. Habit layer — "Since you were last here" panel ──
  console.log("[6/5] /dashboard — habit layer (since-last-visit)");
  const sinceLast = page.locator("text=Since you were last here").first();
  if (await sinceLast.count()) {
    const card = sinceLast.locator("xpath=ancestor::section[1] | xpath=ancestor::div[contains(@class,'rounded')][1]").first();
    const target = (await card.count()) ? card : sinceLast;
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    const box = await target.boundingBox();
    if (box) {
      await page.screenshot({
        path: path.join(OUT, "08-habit-layer.png"),
        clip: {
          x: Math.max(0, box.x - 24),
          y: Math.max(0, box.y - 24),
          width: Math.min(1280, box.width + 48),
          height: box.height + 48,
        },
      });
      console.log("  ✓ 08-habit-layer.png");
    }
  } else {
    console.log("  ⚠ 'Since you were last here' not visible — skipped");
  }

  await browser.close();
  console.log(`\n✅ Done. ${fs.readdirSync(OUT).length} files in ${OUT}`);
})().catch((e) => {
  console.error("\n❌ Capture failed:", e.message);
  process.exit(1);
});
