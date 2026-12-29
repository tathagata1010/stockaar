// When the app is offered, to whom, and with which steps. Also that nothing people type in is
// small enough to make an iPhone zoom.
// Run: npx tsx scripts/check-install.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import * as page from "../app/manifest";
import { AFTER_GOOD, barOf, chromeLink, cornerOf, GAPS, isBusyPlace, isDue, NONE, phoneOf, readFirst, stepsFor } from "../lib/install";

const DAY = 86_400_000, start = Date.UTC(2027, 0, 4, 4);
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const PIXEL = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";

// --- which phone
assert.deepEqual(phoneOf(IPHONE, 5), { os: "ios", inside: null });
assert.deepEqual(phoneOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15", 5), { os: "ios", inside: null }, "an iPad says it is a Mac");
assert.deepEqual(phoneOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15", 0), { os: null, inside: null });
assert.deepEqual(phoneOf(PIXEL, 5), { os: "android", inside: null });
assert.equal(phoneOf(`${IPHONE} Instagram 400.0.0`, 5).inside, "Instagram");
assert.equal(phoneOf(`${PIXEL} [FBAN/FB4A;FBAV/500]`, 5).inside, "Facebook");
assert.equal(phoneOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143 Safari/537.36").os, null);

// --- how often: someone who opens the site every morning and always says not now
let s = { ...NONE };
const shown: number[] = [];
for (let day = 0; day < 60; day++) for (const hour of [0, 1, 9]) {
  const now = start + day * DAY + hour * 3_600_000;
  if (isDue(s, now, true)) { shown.push(day); s = { ...s, times: s.times + 1, last: now }; }
}
assert.deepEqual(shown.slice(0, 6), [0, 1, 3, 7, 14, 21]);
assert.equal(new Set(shown).size, shown.length, "never twice in a day");
assert.ok(shown.every((d, i) => i <= GAPS.length || d - shown[i - 1] >= 7), "never more than weekly after the first ones");
assert.ok(!isDue({ ...NONE, done: start }, start + 100 * DAY, true), "not to someone who has it");
assert.ok(!isDue({ ...NONE, pages: 3 }, start, false) && isDue({ ...NONE, pages: 7 }, start, false), "computers: only people who come back");
assert.ok(readFirst(1) > readFirst(2));
assert.ok(AFTER_GOOD > 5_000, "the note about what was saved is gone by then");
for (const p of ["/auth/login", "/watch", "/play", "/2026", "/account", "/read"]) assert.ok(isBusyPlace(p), p);
for (const p of ["/", "/stock/TCS", "/scans", "/watchlist", "/dashboard"]) assert.ok(!isBusyPlace(p), p);

// --- the steps
for (const p of [phoneOf(IPHONE, 5), phoneOf(PIXEL, 5), phoneOf(`${IPHONE} Instagram`, 5)]) assert.equal(stepsFor(p).length, 3);
assert.match(stepsFor(phoneOf(`${IPHONE} Instagram`, 5))[0].more, /Instagram/);
// An iPhone on iOS 26 gives 18 as its system. Only Safari's own number tells its new bar from the old one.
const OLD = IPHONE.replace("Version/26.0", "Version/18.6"), CHROME = IPHONE.replace("Version/26.0", "CriOS/143.0.0.0"), IPAD = "Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1";
assert.deepEqual([IPHONE, OLD, CHROME, IPAD, IPHONE.replace("Version/26.0", "FxiOS/140")].map(barOf), ["safari26", "safari", "chrome", "ipad", "other"]);
assert.deepEqual([IPHONE, OLD, CHROME, IPAD].map((u) => cornerOf(barOf(u))), ["right", "middle", "top", "top"]);
assert.match(stepsFor(phoneOf(IPHONE, 5), barOf(IPHONE))[0].more, /bottom right/);
assert.match(stepsFor(phoneOf(OLD, 5), barOf(OLD))[0].more, /middle/);
for (const u of [IPHONE, OLD, CHROME, IPAD]) assert.equal(stepsFor(phoneOf(u, 5), barOf(u)).length, 3);
assert.equal(chromeLink("https://example.com/stock/TCS?a=1"), "intent://example.com/stock/TCS?a=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fexample.com%2Fstock%2FTCS%3Fa%3D1;end");

// --- what the phone reads while installing
// The app folder is read as a CommonJS module here, which wraps the default export once more.
const made = page.default as unknown as { default?: typeof page.default }, m = (made.default ?? page.default)();
for (const i of [...m.icons!, ...m.screenshots!]) assert.ok(fs.existsSync(`public${i.src}`) || fs.existsSync(`app${i.src}`), i.src);
for (const shot of m.screenshots!) {
  const b = fs.readFileSync(`public${shot.src}`);
  let at = 2;
  while (!(b[at] === 0xff && b[at + 1] >= 0xc0 && b[at + 1] <= 0xc2)) at += 2 + b.readUInt16BE(at + 2);
  assert.equal(`${b.readUInt16BE(at + 7)}x${b.readUInt16BE(at + 5)}`, shot.sizes, shot.src);
}
const css = fs.readFileSync("app/globals.css", "utf8");
assert.match(css, /any-pointer: coarse[\s\S]{0,200}font-size: 16px !important/, "typing boxes are 16px on touch screens");
assert.match(fs.readFileSync("app/layout.tsx", "utf8"), /viewportFit: "cover"/);
assert.ok(fs.readFileSync("proxy.ts", "utf8").includes("sw.js|offline.html"), "the offline page needs no session");
console.log("install checks passed");
process.exit(0);
