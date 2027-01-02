// Checks the map of the app: that every tool is in Explore once, under one job, with a line on
// what it is for, and that the bar at the foot of a phone always says where somebody is.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { MENU, PRIMARY, activeTop, findTools, jobOf } from "../components/nav-items";
import { JobDots } from "../components/shell/JobDots";
import { placeOf } from "../components/shell/BottomTabs";
import { takesFor } from "../components/shell/take";
import { FEATURES } from "../lib/journeys";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Wordmark } from "../components/Wordmark";

const items = MENU.flatMap((g) => g.items);
assert.equal(MENU.length, 8, "eight jobs: two rows of four on the home page, four rows of two in Explore");
assert.equal(new Set(items.map((i) => i.href)).size, items.length, "a tool has one place");
assert.equal(new Set(items.map((i) => i.label)).size, items.length, "no two tools share a name");
for (const g of MENU) {
  assert(g.items.length >= 4 && g.items.length <= 9, `${g.name} has ${g.items.length} tools`);
  assert(g.name.length <= 8, `${g.name} fits its tile`);
  // Two lines on a card, so that what is in it can be seen without opening it.
  assert(g.inside.length >= 20 && g.inside.length <= 40, `${g.name}: "${g.inside}"`);
  // The drawing stays on its paper, and one dot in it is the one that moves.
  const art = renderToStaticMarkup(createElement(JobDots, { job: g.id })), at = [...art.matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert(at.length >= 7 && at.every(([x, y]) => x >= 2 && x <= 54 && y >= 2 && y <= 34), `${g.name} is drawn inside its box`); assert.equal(art.match(/class="is-mark"/g)?.length, 1);
  for (const i of g.items) {
    assert(i.desc.length >= 12 && i.desc.length <= 46, `${i.label}: "${i.desc}" is ${i.desc.length} letters`);
    assert(["(app)", "(marketing)"].some((d) => existsSync(new URL(`../app/${d}${i.href}`, import.meta.url)) || existsSync(new URL(`../app/${d}${i.href.replace(/\/[^/]+$/, "/[id]")}`, import.meta.url)) || existsSync(new URL(`../app/${d}${i.href.replace(/\/[^/]+$/, "/[slug]")}`, import.meta.url))), `${i.href} is a page`);
  }
}
// The list itself is in the bar, and a stock page is reached by its name.
for (const f of FEATURES) if (!["watchlist"].includes(f.id)) assert(items.some((i) => i.href === f.href), `${f.label} can be found in Explore`);

// People type their own words, not ours.
for (const [typed, href] of [["fii", "/flows"], ["f&o", "/futures"], ["sip", "/tools/sip-calculator"], ["ppf", "/calculators"], ["tax", "/calculators/income-tax"], ["gmp", null], ["ipo", "/ipos"], ["heatmap", "/map"], ["fear", "/mood"], ["concall", "/concalls"], ["portfolio", "/tools/portfolio"], ["compare fund", "/funds/compare"], ["xirr", "/tools/portfolio"], ["gold", "/materials"], ["52 week", "/scans"], ["zzz", null], [" ", null]] as const) {
  const found = findTools(typed).map((r) => r.tool.href);
  if (href) assert(found.slice(0, 3).includes(href), `"${typed}" finds ${href}, not ${found.slice(0, 3)}`); else assert.equal(found.length, 0, `"${typed}" finds nothing, and says so`);
}
for (const i of items) assert.equal(findTools(i.label)[0].tool.href, i.href, `${i.label} comes first under its own name`);

const at = { home: 0, market: 1, list: 3, explore: 4 };
for (const [path, place] of [["/", at.home], ["/dashboard", at.market], ["/mood", at.market], ["/rotation", at.market], ["/indices/nifty-50", at.market], ["/saved", at.list], ["/watchlist", at.list], ["/scans", at.explore], ["/scans/match", at.explore], ["/stock/ITC", at.explore], ["/funds/122639", at.explore], ["/learn/what-is-pe", at.explore], ["/auth/login", -1], ["/account", -1]] as const) assert.equal(placeOf(path), place, path);
assert.equal(jobOf("/stock/M%26M")?.id, "read"); assert.equal(jobOf("/scans/match")?.id, "check"); assert.equal(jobOf("/calculators/ppf")?.id, "plan"); assert.equal(jobOf("/privacy"), null);

const onPage = takesFor("M&M", "/stock/M%26M"), elsewhere = takesFor("ITC", "/news");
assert(!onPage.some((t) => t.label === "Its page") && onPage.every((t) => t.href.includes("M%26M")), "no way to where somebody already is, and names with signs hold");
assert(elsewhere[0].label === "Its page" && !elsewhere.some((t) => t.label === "In the news"));
// Search engines read the letters of the logo as the name of the site. The dot must not swallow one.
assert.equal(renderToStaticMarkup(createElement(Wordmark)).replace(/<[^>]+>/g, ""), "bazaardots");
assert(PRIMARY.every((p) => activeTop(p.href) === p.href) && activeTop("/mood") === "/dashboard" && activeTop("/market") === "/dashboard", "the top bar marks where somebody is");
console.log(`every tool in reach passed: ${items.length} tools under ${MENU.length} jobs`);
