// Run: npx tsx scripts/build-logos.mts
// Finds each company's website and keeps the ones with a usable icon, so pages
// never request a logo that does not exist. Rerun when lib/nse-symbols.ts changes.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { NSE_SYMBOLS } from "../lib/nse-symbols";
import { STOCK_DOMAINS } from "../lib/stock-domains";
import { SMALL, iconUrl } from "../lib/logo-source";
import { yahooFetch } from "../lib/yahoo/client";

const OUT = "lib/logo-domains.json";
const previous: Record<string, string> = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};

/** PNG stores its width at byte 16. Anything else is judged by weight. */
function bigEnough(b: Buffer, min: number): boolean {
  return b.subarray(1, 4).toString() === "PNG" ? b.readUInt32BE(16) >= min : b.length > min * 60;
}

/** Icons that are no logo: the one WordPress shows when none was set, blank squares, and one too coarse to read. Looked at by hand. */
const NOT_A_LOGO = new Set(["e8f5f175ac4ba5f256cfc0a59dad15cb", "d242acde6b1fec81bccabe7de2dd8688", "7bbdf725743d93a834168e4b3c130e32", "1876587f6000d9f1f1edeff40912691a", "5748661d83ffe64a14f6310e1acb111f", "f2e94d598bbbe7d6914fe5231382e249", "d9bde75d33f3b30b3f5a723ed1f562d2", "e362f80dc91f6923c421ca9c0893fe40"]);

async function hasIcon(domain: string, min = 22): Promise<boolean> {
  const res = await fetch(iconUrl(domain), { signal: AbortSignal.timeout(15000), headers: { "User-Agent": "Mozilla/5.0" } }).catch(() => null);
  if (!res?.ok || !/^image\//.test(res.headers.get("content-type") ?? "")) return false;
  const icon = Buffer.from(await res.arrayBuffer());
  return bigEnough(icon, min) && !NOT_A_LOGO.has(createHash("md5").update(icon).digest("hex"));
}

/** Larger icons a site offers for phone home screens, biggest first. */
async function siteIcons(domain: string): Promise<string[]> {
  const home = `https://${domain}/`;
  const res = await fetch(home, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126 Safari/537.36", Accept: "text/html" } }).catch(() => null);
  const html = res?.ok ? (await res.text().catch(() => "")).slice(0, 400_000) : "";
  const base = res?.url || home;
  const icons = [...html.matchAll(/<link\b[^>]*>/gi)].flatMap(([tag]) => {
    const rel = tag.match(/\brel=["']?([^"'>]+)/i)?.[1] ?? "";
    const href = tag.match(/\bhref=["']?([^"'\s>]+)/i)?.[1];
    if (!href || href.startsWith("data:") || !/icon/i.test(rel) || /mask/i.test(rel)) return [];
    const size = Number(tag.match(/\bsizes=["']?(\d+)/i)?.[1] ?? (/apple/i.test(rel) ? 120 : 16));
    try { return size >= 32 ? [{ size, url: new URL(href, base).href }] : []; } catch { return []; }
  });
  const found = icons.sort((a, b) => b.size - a.size).map((i) => i.url);
  return [...found, new URL("/apple-touch-icon.png", base).href].filter((u) => u.startsWith("https://")).slice(0, 4);
}

const clean = (site: string) => site.replace(/^https?:\/\//i, "").replace(/[/?#].*$/, "").toLowerCase();

async function website(symbol: string): Promise<string | null> {
  const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol + ".NS")}?modules=assetProfile`;
  const res = await yahooFetch(url).catch(() => null);
  const site = res?.ok ? (await res.json())?.quoteSummary?.result?.[0]?.assetProfile?.website : null;
  return typeof site === "string" ? clean(site) : null;
}

const found: Record<string, string> = {};
const queue = [...NSE_SYMBOLS];
await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (let e = queue.shift(); e; e = queue.shift()) {
      const known = previous[e.symbol];
      const site = known && !known.startsWith(SMALL) ? known : (known?.slice(SMALL.length) ?? (await website(e.symbol)));
      const tries = [...new Set([site, site?.replace(/^www\./, ""), STOCK_DOMAINS[e.symbol]].filter((d): d is string => !!d))];
      for (const d of tries) {
        if (await hasIcon(d)) { found[e.symbol] = d; break; }
      }
      if (!found[e.symbol] && site && !site.startsWith("https://")) {
        for (const url of await siteIcons(site)) {
          if (await hasIcon(url)) { found[e.symbol] = url; break; }
        }
      }
      // Last resort: a 16px icon, drawn at its own size rather than blown up.
      for (const d of found[e.symbol] ? [] : tries) {
        if (await hasIcon(d, 16)) { found[e.symbol] = SMALL + d; break; }
      }
    }
  }),
);
const sorted = Object.fromEntries(Object.entries(found).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(OUT, JSON.stringify(sorted, null, 0).replace(/","/g, '",\n"') + "\n");
// The browser only needs to know which logos exist, not where they come from.
const names = (small: boolean) => Object.entries(sorted).filter(([, v]) => v.startsWith(SMALL) === small).map(([k]) => k).join(" ");
fs.writeFileSync("lib/logo-index.json", JSON.stringify({ full: names(false), small: names(true) }, null, 1) + "\n");
console.log(`${Object.keys(sorted).length} of ${NSE_SYMBOLS.length} companies have a usable logo`);
console.log("missing, largest names first in the list:", NSE_SYMBOLS.filter((e) => !found[e.symbol]).slice(0, 40).map((e) => e.symbol).join(" "));
process.exit(0);
