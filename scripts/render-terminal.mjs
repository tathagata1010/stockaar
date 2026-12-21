import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SHOTS = path.join(ROOT, "shots");

const data = JSON.parse(fs.readFileSync(path.join(SHOTS, "guidance-demo.json"), "utf8"));

const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function highlightJson(obj) {
  const json = JSON.stringify(obj, null, 2);
  return escape(json)
    .replace(/&quot;([^&]+)&quot;(\s*:)/g, '<span class="k">&quot;$1&quot;</span>$2')
    .replace(/:\s*&quot;([^&]*)&quot;/g, ': <span class="s">&quot;$1&quot;</span>')
    .replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="n">$1</span>')
    .replace(/:\s*(true|false|null)/g, ': <span class="b">$1</span>');
}

const signalsBlock = highlightJson(data.signals);
const elapsedSec = (data.elapsedMs / 1000).toFixed(1);
const totalTokens = data.totalTokens.toLocaleString();
const inputTokens = data.promptTokens.toLocaleString();

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #0a0a0a; }
  body { font-family: 'Cascadia Mono', 'Consolas', 'Courier New', monospace; }
  .frame {
    width: 1280px;
    background: #012456;
    border: 1px solid #1a3a7a;
    box-shadow: 0 30px 80px rgba(0,0,0,.6);
    overflow: hidden;
  }
  .titlebar {
    height: 32px;
    background: linear-gradient(180deg, #1a3a7a 0%, #0e2456 100%);
    display: flex;
    align-items: center;
    padding: 0 12px;
    color: #cfd8ec;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: .3px;
    border-bottom: 1px solid #2a4a8a;
  }
  .titlebar .icon { width: 14px; height: 14px; background: #4a7fc7; margin-right: 8px; border-radius: 2px; }
  .titlebar .controls { margin-left: auto; display: flex; gap: 4px; }
  .titlebar .controls span {
    width: 28px; height: 22px; display: inline-flex; align-items: center; justify-content: center;
    color: #cfd8ec; font-size: 13px;
  }
  .content {
    padding: 18px 22px 28px;
    color: #f4f4f4;
    font-size: 16px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .dim { color: #9bb3d8; }
  .prompt { color: #f4f4f4; }
  .path { color: #6ad8ff; }
  .cmd { color: #ffffff; }
  .ok { color: #6cf06c; }
  .arrow { color: #6ad8ff; }
  .label { color: #ffd87a; }
  .json { color: #e6e6e6; font-size: 14.5px; line-height: 1.5; }
  .k { color: #6ad8ff; }
  .s { color: #ffb86c; }
  .n { color: #b3ff66; }
  .b { color: #ff79c6; }
  .cursor { display: inline-block; width: 9px; height: 18px; background: #f4f4f4; vertical-align: -3px; margin-left: 2px; animation: none; }
  .blank { height: 14px; }
</style></head><body>
<div class="frame">
  <div class="titlebar">
    <span class="icon"></span>
    <span>Windows PowerShell — stockaar</span>
    <span class="controls"><span>—</span><span>▢</span><span>×</span></span>
  </div>
  <div class="content"><span class="dim">Windows PowerShell
Copyright (C) Microsoft Corporation. All rights reserved.</span>

<span class="prompt">PS </span><span class="path">E:\\stockaar</span><span class="prompt">&gt; </span><span class="cmd">node scripts/demo-extract.mjs</span>

<span class="arrow">→</span> POST <span class="dim">https://integrate.api.nvidia.com/v1/chat/completions</span>
  <span class="label">model</span>  : meta/llama-4-maverick-17b-128e-instruct
  <span class="label">prompt</span> : Hexaware Q3 FY26 earnings call (verbatim transcript)
  <span class="label">input</span>  : ${inputTokens} tokens   <span class="dim">·  context window: 1,048,576</span>

<span class="ok">✓</span> ${data.signals.length} signals extracted in <span class="ok">${elapsedSec}s</span> <span class="dim">·</span> ${totalTokens} total tokens <span class="dim">·</span> <span class="ok">$0.000</span> <span class="dim">(NVIDIA NIM free tier)</span>

<span class="json">${signalsBlock}</span>

<span class="prompt">PS </span><span class="path">E:\\stockaar</span><span class="prompt">&gt; </span><span class="cursor"></span>
<div class="blank"></div></div>
</div>
</body></html>`;

const htmlPath = path.join(SHOTS, "_terminal.html");
fs.writeFileSync(htmlPath, html);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1320, height: 2000 },
  deviceScaleFactor: 1.5,
});
const page = await context.newPage();
await page.goto("file:///" + htmlPath.replace(/\\/g, "/"));
await page.waitForTimeout(400);
const frame = page.locator(".frame");
const box = await frame.boundingBox();
await page.screenshot({
  path: path.join(SHOTS, "09-terminal-guidance.png"),
  clip: { x: box.x, y: box.y, width: box.width, height: box.height },
});
await browser.close();
fs.unlinkSync(htmlPath);
console.log(`✓ shots/09-terminal-guidance.png`);
