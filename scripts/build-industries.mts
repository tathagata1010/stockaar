// Run: npm run industries
// Saves NSE's own industry classification for every company in lib/nse-symbols.ts to
// lib/industries.json, so a company is compared with companies that do the same thing
// (an airline with airlines, not with a jeweller that shares the "Consumer" sector).
// NSE blocks scripts on its quote API, so this reads the same classification from each
// company's screener.in page: one request a second, about 13 minutes for 750 companies.
// It resumes where it stopped; pass --all to fetch every company again.
import fs from "node:fs";
import { NSE_SYMBOLS } from "../lib/nse-symbols";

type Industry = { broad: string; basic: string };
const FILE = "lib/industries.json";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36";
const again = process.argv.includes("--all");

const saved: Record<string, Industry> = !again && fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
const todo = NSE_SYMBOLS.filter((e) => !saved[e.symbol]);
console.log(`${Object.keys(saved).length} saved, ${todo.length} to fetch`);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clean = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

function read(html: string): Industry | null {
  const found: Partial<Record<"Broad Industry" | "Industry", string>> = {};
  for (const m of html.matchAll(/<a[^>]+href="\/market\/[A-Z0-9/]+"[^>]*>([\s\S]*?)<\/a>/g)) {
    const title = m[0].match(/title="([^"]+)"/)?.[1];
    if (title === "Broad Industry" || title === "Industry") found[title] = clean(m[1]);
  }
  if (!found.Industry) return null;
  return { broad: found["Broad Industry"] ?? found.Industry, basic: found.Industry };
}

async function fetchOne(symbol: string): Promise<Industry | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`https://www.screener.in/company/${encodeURIComponent(symbol)}/`, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (res?.status === 429) { await sleep(30_000); continue; }
    if (!res?.ok) { await sleep(3_000); continue; }
    return read(await res.text());
  }
  return null;
}

let done = 0;
const missed: string[] = [];
for (const e of todo) {
  const found = await fetchOne(e.symbol);
  if (found) saved[e.symbol] = found;
  else missed.push(e.symbol);
  if (++done % 25 === 0 || done === todo.length) {
    const sorted = Object.fromEntries(Object.entries(saved).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(FILE, JSON.stringify(sorted, null, 0).replace(/\},"/g, '},\n"') + "\n");
    console.log(`${done}/${todo.length} (${missed.length} not found)`);
  }
  await sleep(1_100);
}
if (missed.length) console.log(`not found, kept on their current grouping: ${missed.join(" ")}`);
