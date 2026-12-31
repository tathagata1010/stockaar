// What people send, and what we count about it: every page has a picture of its own, no words can
// be put in our mouth, and the link says only where it was sent.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { APPS, cardCode, placeOf, plainPath, sentLink } from "../lib/came";
import { fit, LAYOUT, SHAPES } from "../lib/card-art";
import { apart, chipWide, type Chip } from "../lib/field";
import { LINES, MARKET_PAGES } from "../lib/card-lines";
import { cardOf, pageOf, sayOf } from "../lib/cards";
import { CALCS } from "../lib/calc";
import { cardUrl, preview } from "../lib/seo";
import { briefSubject, buildBriefHtml, FEATURES, todaysBrief, TRY } from "../lib/newsletter";
import { SCANS } from "../lib/scans";
import { ALL_SECTORS } from "../lib/nse-symbols";
import { THEMES } from "../lib/themes";

let n = 0;
const check = async (name: string, run: () => void | Promise<void>) => { await run(); n++; console.log(`  ok ${name}`); };
console.log("Cards");

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p.replace(/\\/g, "/")]; });
const pages = walk("app").filter((p) => p.endsWith("/page.tsx")), OWN = /\/(account|alerts|watchlist|research|read|auth|admin)(\/|$)/;

await check("every open page has its own title and picture when its link is sent", () => {
  for (const p of pages.filter((p) => !OWN.test(p) && p !== "app/page.tsx")) {
    const s = readFileSync(p, "utf8");
    if (/[rR]edirect\(/.test(s) && !/metadata|generateMetadata/.test(s)) continue;
    assert.ok(/preview\(|calcMeta\(/.test(s), `${p} has no preview`);
  }
});
await check("a page's own words go with its link", () => {
  const p = preview({ title: "Map", description: "d", alternates: { canonical: "/map" } }), og = p.openGraph as { title: string; url: string; images: { url: string }[] };
  assert.equal(og.title, "Map"); assert.equal(og.url, "/map"); assert.ok(og.images[0].url.startsWith("/card?of=%2Fmap&d=")); assert.equal(p.alternates!.canonical, "/map");
});
await check("every page in the sitemap has words of its own", () => {
  const listed = [...readFileSync("app/sitemap.ts", "utf8").matchAll(/path: "(\/[^"]*)"/g)].map((m) => m[1]);
  const worked = new Set(["/", "/week", "/mood", "/concalls", "/results", "/funds", "/ipos"]);
  for (const p of listed) assert.ok(worked.has(p) || p in LINES || p in MARKET_PAGES || CALCS.some((c) => c.href === p), `${p} has no line in lib/card-lines.ts`);
  for (const p of [...Object.keys(LINES), ...Object.keys(MARKET_PAGES)]) assert.ok(existsSync(`app/(app)${p}/page.tsx`) || existsSync(`app/(marketing)${p}/page.tsx`), `${p} is not a page`);
  for (const [p, [a, b]] of Object.entries(LINES)) { assert.ok(a.length < 62 && b.length < 72, `${p} is too long`); assert.ok(!/\b(buy now|best stock|multibagger|guarantee|no\. 1|real-time)\b/i.test(a + b), p); }
});
await check("only our own addresses are drawn, and nothing typed into one is repeated", async () => {
  for (const bad of [null, "", "https://evil.test/x", "//evil.test", "javascript:alert(1)", `/${"a".repeat(1000)}`]) assert.equal(pageOf(bad), null, String(bad));
  for (const of of ["/stock/HACKED-WORDS", "/scans/hacked-words", "/learn/hacked-words", "/themes/hacked-words", "/calculators/sip?monthly=hacked", "/calculators/xirr?flows=hacked-words", "/hacked-words", "/compare/hacked-vs-words", "/funds/hacked-words", "/investors/hacked-words", "/sectors/hacked-words", "/indices/hacked-words"]) {
    const c = await cardOf(of); assert.ok(c.head, of); assert.ok(!/hacked/i.test([c.kicker, c.head, c.tail, c.more, c.foot].join(" ")), of);
  }
});
await check("every calculator, scan and theme has a card, and says it is not advice", async () => {
  for (const of of [...CALCS.map((c) => `/calculators/${c.id}`), ...SCANS.map((s) => `/scans/${s.id}`), ...THEMES.map((t) => `/themes/${t.id}`), ...ALL_SECTORS.map((s) => `/sectors/${encodeURIComponent(s)}`), "/stock/ITC", "/stock/M%26M", "/week", "/mood", "/concalls", "/results", "/funds", "/map", "/"]) {
    const c = await cardOf(of), words = [c.kicker, c.head, c.tail, c.more].filter(Boolean).join(" ");
    assert.match(c.foot, /not investment advice/i, of); assert.ok(!/NaN|undefined|Infinity|null/.test(words), `${of}: ${words}`);
    for (const shape of ["wide", "square", "tall"] as const) {
      const L = LAYOUT[shape];
      assert.ok(fit(c, L.words.w, L.words.h, [...L.sizes], L.small).fits, `${of} does not fit ${shape}: ${words}`);
      const a = c.art(L.art.w, L.art.h);
      assert.ok(a.looks.length, of);
      for (const l of a.looks) assert.ok(l.x - l.r >= -1 && l.x + l.r <= L.art.w + 1 && l.y - l.r >= -1 && l.y + l.r <= L.art.h + 1 && l.r > 0, `${of} ${shape}: a dot is cut off at ${Math.round(l.x)},${Math.round(l.y)}`);
    }
  }
});
await check("a shared sum shows the figures that were typed", async () => {
  const a = await cardOf("/calculators/sip/sum?monthly=5000&years=20"), b = await cardOf("/calculators/sip");
  assert.match(a.head, /₹5,000 a month for 20 years/); assert.notEqual(a.head, b.head); assert.ok(sayOf(a).startsWith(a.head));
});
await check("names on a picture never cover each other", () => {
  const chips: Chip[] = [{ x: 200, y: 200, text: "Pharma", n: 19 }, { x: 205, y: 204, text: "Textiles", n: 4 }, { x: 5, y: 210, text: "Consumer", n: 4 }, { x: 210, y: 190, text: "Others", n: 13 }], out = apart(chips, 25, 460, 440);
  for (const [i, a] of out.entries()) { const half = chipWide(a, 25) / 2; assert.ok(a.x - half >= -0.5 && a.x + half <= 460.5); for (const b of out.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= (chipWide(a, 25) + chipWide(b, 25)) / 2 - 1 || Math.abs(a.y - b.y) >= 25 * 1.52, `${a.text} on ${b.text}`); }
  assert.equal(SHAPES.wide.width / SHAPES.wide.height > 1.9, true);
});
await check("where someone came from is known only by name", () => {
  const at = "https://site.test/scans/x";
  assert.equal(placeOf(`${at}?via=whatsapp`, ""), "whatsapp"); assert.equal(placeOf(`${at}?utm_source=Telegram&utm_medium=messaging`, ""), "telegram"); assert.equal(placeOf(`${at}?via=<script>`, ""), "other");
  assert.equal(placeOf(at, ""), "direct"); assert.equal(placeOf(at, "https://site.test/map"), null); assert.equal(placeOf(at, "https://www.google.co.in/"), "google"); assert.equal(placeOf(at, "https://notgoogle.com/"), "other");
  assert.equal(placeOf(at, "https://t.co/abc"), "x"); assert.equal(placeOf(at, "android-app://com.whatsapp/"), "whatsapp"); assert.equal(placeOf(at, "https://chatgpt.com/"), "chatgpt"); assert.equal(placeOf(at, "nonsense"), "other");
});
await check("sending a page on drops the last sender's mark and keeps the rest", () => {
  assert.equal(plainPath("https://site.test/compare/a-vs-b?via=whatsapp&f=1&utm_source=x&fbclid=2"), "/compare/a-vs-b?f=1");
  assert.equal(sentLink("https://site.test", "/calculators/sip/sum?monthly=5000", "whatsapp"), "https://site.test/calculators/sip/sum?monthly=5000&via=whatsapp");
  assert.equal(new URL(APPS.whatsapp("71 of every 100 & more", "https://site.test/a?via=whatsapp")).searchParams.get("text"), "71 of every 100 & more\nhttps://site.test/a?via=whatsapp");
});
await check("the code for a website is plain, safe HTML", () => {
  const code = cardCode("https://site.test", "/stock/M%26M", `"><script>alert(1)</script>`);
  assert.ok(!/<script/.test(code)); assert.ok(code.includes("via=card") && code.includes("/card?of=%2Fstock%2FM%2526M")); assert.ok(!/<iframe|javascript:/.test(code));
  assert.equal(new URL(cardUrl("/stock/M%26M"), "https://site.test").searchParams.get("of"), "/stock/M%26M");
});
await check("the email and the pictures page only point to pages that are there", () => {
  const shown = [...readFileSync("app/(app)/pictures/page.tsx", "utf8").match(/const paths = \[(.*)\];/)![1].matchAll(/"(\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(shown.length >= 4);
  for (const p of [...TRY.map((t) => t[0]), ...FEATURES.map((f) => f[2]), ...shown]) assert.ok(existsSync(`app/(app)${p}/page.tsx`) || CALCS.some((c) => !c.href && `/calculators/${c.id}` === p), `${p} is not a page`);
});
await check("the morning email leads with the day's finding, can be passed on, and promises only what there is", async () => {
  const days = await Promise.all([0, 1, 2, 3, 4].map((d) => todaysBrief(Date.parse("2026-12-28T02:00:00Z") + d * 86_400_000)));
  assert.ok(new Set(days.map((b) => b.next.path)).size === 5, "something else to try each day"); assert.ok(new Set(days.map((b) => b.path)).size > 1, "not the same finding every day");
  for (const brief of days) {
    const subject = briefSubject(brief); assert.ok(subject.length > 12 && subject.length < 90, subject);
    const html = buildBriefHtml({ brief, dateStr: "Tuesday", indices: [{ name: "Nifty 50", price: 26000, changePct: -0.4 }], gainers: [{ symbol: "M&M", lastPrice: 1, changePct: 3 }], losers: [{ symbol: "ITC", lastPrice: 1, changePct: -2 }], siteUrl: "https://site.test", unsubscribeUrl: "https://site.test/u?t=1" });
    assert.ok(html.includes("https://wa.me/?text=") && html.includes("via%3Dwhatsapp") && html.includes("via=newsletter") && html.includes("/card?of=") && html.includes("Unsubscribe") && html.includes("/pricing?via=newsletter") && html.includes("Also free on") && html.includes("Not investment advice"));
    assert.ok(!/real-time|should i buy|days free|gradient|start pro|uppercase|undefined|NaN|&(?!amp;|lt;|gt;|quot;|#9679;)/i.test(html)); assert.ok(html.length < 100_000);
  }
});
console.log(`${n} checks passed`);
process.exit(0);
