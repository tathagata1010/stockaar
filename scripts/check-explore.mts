// Checks the map of the app: that every tool is in Explore once, under one job, with a line on
// what it is for, and that the bar at the foot of a phone always says where somebody is.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { MENU, PRIMARY, activeTop, jobOf } from "../components/nav-items";
import { placeOf } from "../components/shell/BottomTabs";
import { takesFor } from "../components/shell/take";
import { FEATURES } from "../lib/journeys";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Wordmark } from "../components/Wordmark";

const items = MENU.flatMap((g) => g.items);
assert.equal(MENU.length, 8, "eight jobs fill two rows of four");
assert.equal(new Set(items.map((i) => i.href)).size, items.length, "a tool has one place");
assert.equal(new Set(items.map((i) => i.label)).size, items.length, "no two tools share a name");
for (const g of MENU) {
  assert(g.items.length >= 4 && g.items.length <= 9, `${g.name} has ${g.items.length} tools`);
  assert(g.name.length <= 8, `${g.name} fits its tile`);
  for (const i of g.items) {
    assert(i.desc.length >= 12 && i.desc.length <= 46, `${i.label}: "${i.desc}" is ${i.desc.length} letters`);
    assert(["(app)", "(marketing)"].some((d) => existsSync(new URL(`../app/${d}${i.href}`, import.meta.url)) || existsSync(new URL(`../app/${d}${i.href.replace(/\/[^/]+$/, "/[id]")}`, import.meta.url)) || existsSync(new URL(`../app/${d}${i.href.replace(/\/[^/]+$/, "/[slug]")}`, import.meta.url))), `${i.href} is a page`);
  }
}
// The list itself is in the bar, and a stock page is reached by its name.
for (const f of FEATURES) if (!["watchlist"].includes(f.id)) assert(items.some((i) => i.href === f.href), `${f.label} can be found in Explore`);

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
