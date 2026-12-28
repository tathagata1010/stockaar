// Makes the four launch pictures from real screens, dated with the prices they show.
// Start the site, then run: npm run pictures -- http://localhost:3000
import fs from "node:fs";
import { chromium } from "playwright";

const B = process.argv[2] ?? "http://localhost:3000";
const out = "docs/images/launch";
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const shoot = async (path, prepare, clip, width = 820) => { const c = await b.newContext({ viewport: { width, height: 1400 }, deviceScaleFactor: 2, colorScheme: "light" }); const p = await c.newPage(); await p.goto(B + path, { waitUntil: "load" }); await p.waitForTimeout(2000); const box = await prepare(p); await p.waitForTimeout(1200); const png = await p.screenshot({ clip: box ?? clip }); await c.close(); return png; };
const around = async (loc, pad = 0) => { await loc.scrollIntoViewIfNeeded(); const r = await loc.boundingBox(); return { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.width + pad * 2, height: r.height + pad * 2 }; };
const jobs = [
  ["1-track-record", "Does a volume surge tell you anything?", "We replayed our own scan over the past year.", "/scans/volume-surge", async (p) => around(p.locator("section, div").filter({ has: p.getByRole("heading", { name: "What happened next" }) }).last()), 480],
  ["2-type-what-you-want", "अपनी भाषा में शेयर ढूँढिए", "Type what you want in Hindi or English. You always see the exact filters it used.", "/screener", async (p) => { await p.getByPlaceholder("Describe the stocks you want, in English or Hindi").fill("कम कर्ज़ वाली छोटी कंपनियाँ जिनका मुनाफ़ा बढ़ रहा है"); await p.getByRole("button", { name: "Find", exact: true }).click(); await p.waitForURL("**/screener?**"); await p.waitForTimeout(2500); const top = await p.locator("h1").boundingBox(); const end = await p.locator("h2", { hasText: "stocks match" }).boundingBox(); return { x: 0, y: top.y - 16, width: 560, height: end.y + end.height - top.y + 32 }; }, 560],
  ["3-market-map", "The whole market in one picture", "Bigger boxes are bigger companies. Deeper colours moved more.", "/map", async (p) => around(p.locator("[aria-label='Colour by']").locator("xpath=../following-sibling::div[1]")), 880],
  ["4-against-its-sector", "Where does ITC stand in its sector?", "Each thin line is a company. The thick one is ITC.", "/stock/ITC", async (p) => around(p.locator("#peers ul").first(), 12), 560],
];
const dated = await b.newPage(); await dated.goto(B + "/scans/volume-surge"); const asOf = (await dated.getByText(/Prices up to/).first().innerText()).match(/Prices up to [^.]+/)[0]; await dated.close();
const font = "'IBM Plex Sans','Segoe UI','Nirmala UI',sans-serif";
for (const [name, title, sub, path, prepare, width] of jobs) {
  const png = await shoot(path, prepare, null, width);
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.setContent(`<body style="margin:0;width:1080px;height:1350px;box-sizing:border-box;padding:72px;display:flex;flex-direction:column;background:#fff;color:#182642;font-family:${font}"><div style="font-size:38px;font-weight:700">bazaard<span style="display:inline-block;width:.54em;height:.54em;border-radius:50%;background:#e08c00;margin:0 .05em"></span>ts</div><h1 style="font-size:66px;line-height:1.12;margin:44px 0 16px;letter-spacing:-1.2px">${title}</h1><p style="font-size:31px;line-height:1.4;margin:0;color:#5e6674">${sub}</p><div style="flex:1;min-height:0;display:flex;align-items:center;margin:40px 0"><img src="data:image/png;base64,${png.toString("base64")}" style="max-width:100%;max-height:100%;margin:auto;border:1px solid #d9dde4;border-radius:10px"></div><div style="border-top:2px solid #e2e5ea;padding-top:22px;font-size:24px;color:#5e6674;display:flex;justify-content:space-between"><span>stockaar.vercel.app</span><span>${asOf}. Not investment advice.</span></div></body>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${name}.png` }); await p.close(); console.log(name);
}
await b.close();
