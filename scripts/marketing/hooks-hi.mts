// Six short Hindi videos built to hold people from the first frame. Makes them; posts nothing.
//   hooks-hi.mts <folder> <name>            the finished video (or stills, without ffmpeg)
//   hooks-hi.mts <folder> <name> --peek 0,0.5,1.2   single moments, with guessed timing
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { makeFilm, openStage } from "../../lib/marketing/film";
import { soundsHindi, unreadable } from "../../lib/marketing/hindi";
import { seedOf } from "../../lib/marketing/sound";
import { photograph, type Step, type Takes } from "../../lib/marketing/takes";
import { layOut, plainSay, type Over, type Scene, type Shot } from "../../lib/marketing/timeline";
import { speak } from "../../lib/marketing/voice";

const SITE = "https://bazaardots.app", date = "2027-01-02";
const pct = (a: number, b: number) => (b / a - 1) * 100;
const lakh = (a: number, b: number) => Math.round((1e5 * b) / a);
/** Stops when a spoken figure is not what the source says. */
const check = (what: string, said: number, real: number, room: number) => { if (Math.abs(said - real) > room) throw new Error(`${what}: the script says ${said}, the source says ${real}`); };
const lines = JSON.parse(fs.readFileSync("scripts/marketing/hooks-hi.json", "utf8")) as { tcs: number[]; silverUp: number[]; silverDown: number[]; zomato: number[]; swiggy: number[] };

// NSE closes as Yahoo and the site show them.
const Z = { a: 278.05, b: 417.95 }, S = { a: 386.25, b: 188.13 }, AG = { jan25: 83.85, top: 351.91, feb2: 219.94, now: 140.82 }, T = { a: 2503, top: 4553.75, b: 2506 };
check("Zomato", 1.5, Z.b / Z.a, 0.01); check("Swiggy", 49, lakh(S.a, S.b) / 1000, 0.5);
check("silver left", 40, lakh(AG.top, AG.now) / 1000, 0.3); check("silver rose", 4, AG.top / AG.jan25, 0.25); check("silver in four days", 37, -pct(AG.top, AG.feb2), 0.6); check("silver since 2025", 68, pct(AG.jan25, AG.now), 0.5); check("silver since the top", 60, -pct(AG.top, AG.now), 0.3);
check("TCS", 3, T.b - T.a, 0.01); check("TCS from the top", 55, lakh(T.top, T.b) / 1000, 0.3);
// SEBI, "Profitability of Individual Traders in the Equity Derivatives Segment (FY25–FY26)", August 2026.
const LOST = 91_685e7, perSecond = LOST / (365 * 86_400);
check("crore an hour", 10, (perSecond * 3600) / 1e7, 0.5); check("of a hundred", 88, 87.7, 0.5);
// A monthly SIP of 10,000 from February 2013, HDFC Flexi Cap's own daily NAVs from AMFI, up to 24 December 2026.
const D = 6_061_369, R = 5_693_527, PAID = 1_670_000;
check("the word", 3.7, (D - R) / 1e5, 0.05);
// ITC, July to September 2026: cigarettes 3,813, other consumer goods 558, farm 511, paper 282 (crore).
check("cigarettes", 74, (3813 / (3813 + 558 + 511 + 282)) * 100, 0.5);

type Film = { shots: Shot[]; over?: Over; tour?: Step[]; fine: (s: Scene) => string };
const shown = "1 जनवरी 2027 तक";
const FILMS: Record<string, Film> = {
  duel: {
    shots: [
      { say: "Zomato या Swiggy? एक ने पैसा *डेढ़ गुना* किया। दूसरे ने *आधा!*", show: "piles", hook: true, look: "sun", rows: [{ name: "Zomato", from: 1e5, to: lakh(Z.a, Z.b) }, { name: "Swiggy", from: 1e5, to: lakh(S.a, S.b) }] },
      { say: "2026 की शुरुआत में ₹1 लाख लगाए होते, तो Zomato में बनते *₹1.5 लाख*। Swiggy में बचते *₹49 हज़ार*।", show: "race", start: 1e5, rows: [{ name: "Zomato", points: lines.zomato }, { name: "Swiggy", points: lines.swiggy }], from: "31 दिसंबर 2025", to: "1 जनवरी 2027", look: "paper" },
      { say: "काम एक जैसा, *हिसाब अलग*। Swiggy को सिर्फ़ तीन महीने में *₹922 करोड़* का घाटा हुआ।", show: "count", value: 922, before: "₹", after: " करोड़", under: "Swiggy का घाटा, सिर्फ़ तीन महीने में", look: "red" },
      { say: "और Zomato? वह *मुनाफ़े में* है। पर सस्ता नहीं। ₹1 के मुनाफ़े के लिए लोग *₹789* दे रहे हैं।", show: "count", value: 789, before: "₹", under: "Zomato के ₹1 के सालाना मुनाफ़े का दाम" },
      { say: "आप किससे *मँगाते हैं?* Z या S, नीचे लिखिए।", show: "end", path: "/compare", choices: ["Z", "S"] },
    ],
    fine: (s) => (s.show === "count" ? (s.value === 922 ? "Swiggy के नतीजे, जुलाई से सितंबर 2026" : "bazaardots.app, 2 जनवरी 2027") : `NSE के बंद भाव, ${shown}। Zomato का नाम अब Eternal है`),
  },
  silver: {
    shots: [
      { say: "₹1 लाख की चाँदी। 11 महीने बाद बचे सिर्फ़ *₹40 हज़ार!*", show: "piles", hook: true, look: "blue", rows: [{ name: "29 जनवरी 2026 को ली चाँदी", from: 1e5, to: lakh(AG.top, AG.now) }] },
      { say: "उससे पहले, 13 महीने में चाँदी *चार गुना* हो गई थी। हर तरफ़ *बस चाँदी* की बात थी।", show: "line", title: "Silver ETF का दाम", points: lines.silverUp, from: "जनवरी 2025", to: "29 जनवरी 2026", pct: pct(AG.jan25, AG.top) },
      { say: "फिर चार दिन में *37% साफ़!* और उसके बाद भी गिरती रही।", show: "line", reveal: true, title: "Silver ETF का दाम", points: lines.silverDown, from: "29 जनवरी 2026", to: "1 जनवरी 2027", pct: pct(AG.top, AG.now) },
      { say: "जिसने जनवरी 2025 में ली, वह अब भी *68% ऊपर* है। जिसने जनवरी 2026 में ली, वह *60% नीचे*।", show: "piles", look: "sun", rows: [{ name: "जनवरी 2025", from: 1e5, to: lakh(AG.jan25, AG.now) }, { name: "जनवरी 2026", from: 1e5, to: lakh(AG.top, AG.now) }] },
      { say: "आपने चाँदी *कब ली थी?* महीना नीचे लिखिए।", show: "end", path: "/etfs" },
    ],
    fine: () => "Nippon India Silver ETF, NSE के बंद भाव",
  },
  fno: {
    over: { meter: { perSecond, label: "वीडियो शुरू होने से अब तक" } },
    shots: [
      { say: "F&O में लोग हर घंटे *₹10 करोड़* हारते हैं! यह मीटर *चलता रहेगा*।", show: "meter", hook: true, look: "red" },
      { say: "100 में से *88 लोग* हारे। यह मैं नहीं, *SEBI* कह रही है।", show: "people", fall: 88, fell: "हारे", stood: "नहीं हारे", look: "ink" },
      { say: "एक साल में *₹91 हज़ार करोड़* से ज़्यादा गए। हर आदमी के औसतन *₹1.17 लाख*।", show: "count", value: 91685, before: "₹", after: " करोड़", under: "आम लोगों का घाटा, एक साल में", look: "paper" },
      { say: "और हर 100 में से *43 लोग* 30 साल से भी छोटे हैं।", show: "count", value: 43, of: 100, under: "की उम्र 30 साल से कम", look: "sun" },
      { say: "जो दोस्त F&O करता है, *उसे यह भेजिए*। शायद उसके काम आए।", show: "end" },
    ],
    fine: (s) => (s.show === "meter" ? "SEBI, अगस्त 2026। साल 2025-26 का औसत" : "SEBI की रिपोर्ट, अगस्त 2026। साल 2025-26"),
  },
  fund: {
    shots: [
      { say: "आपके म्यूचुअल फ़ंड के नाम में यह *एक शब्द* है? इसकी क़ीमत *₹3.7 लाख* निकली!", show: "slip", hook: true, look: "mint", small: "आपका म्यूचुअल फ़ंड", name: "ABC Flexi Cap Fund", word: "Regular", rest: "Plan", stamp: "−₹3.7 लाख" },
      { say: "*फ़ंड वही*। *मैनेजर वही*। पर Regular में एजेंट का *कमीशन* हर साल आपके पैसे से कटता है।", show: "tags", items: ["फ़ंड वही", "मैनेजर वही", "कमीशन अलग"], sign: "", look: "ink" },
      { say: "हर महीने ₹10 हज़ार, क़रीब 14 साल तक। Direct में बने *₹60.6 लाख*। Regular में *₹56.9 लाख*।", show: "piles", rows: [{ name: "Direct", from: PAID, to: D }, { name: "Regular", from: PAID, to: R }], look: "sun", stamp: "−₹3.7 लाख" },
      { say: "सलाह चाहिए, तो कमीशन *ठीक भी* हो सकता है। पर आपको *पता तो हो!*", show: "title", look: "blue" },
      { say: "अपना फ़ंड खोलिए। *Direct या Regular?* नीचे लिखिए।", show: "end", path: "/funds", choices: ["Direct", "Regular"] },
    ],
    fine: (s) => (s.show === "piles" || s.show === "slip" ? "HDFC Flexi Cap, AMFI के NAV, फ़रवरी 2013 से 24 दिसंबर 2026" : ""),
  },
  quiz: {
    over: { clock: { seconds: 10, endsAt: 5 } },
    tour: [{ do: "goto", path: "/play" }, { do: "wait", ms: 3500 }, { do: "take", as: "play", tall: 1400, marks: {} }],
    shots: [
      { say: "यह कंपनी *आपके घर* में है! *10 सेकंड* में नाम बताइए।", show: "clue", hook: true, look: "red", art: "house" },
      { say: "पहला सुराग़। यह कंपनी *आटा* बेचती है।", show: "clue", tag: "सुराग़ 1", art: "flour", look: "mint" },
      { say: "दूसरा। बच्चों की *कॉपी* भी।", show: "clue", tag: "सुराग़ 2", art: "copy", look: "sun" },
      { say: "तीसरा। ₹100 के मुनाफ़े में *₹74* सिगरेट से आते हैं!", show: "count", value: 74, of: 100, before: "₹", under: "सिगरेट से, हर ₹100 के मुनाफ़े में", look: "ink" },
      { say: "तीन, दो, *एक!*", show: "title", look: "red" },
      { say: "यह है *ITC!* आशीर्वाद आटा और क्लासमेट कॉपी, दोनों इसी के हैं।", show: "title", look: "sun", reveal: true },
      { say: "ऐसी एक *नई पहेली* रोज़, मुफ़्त।", show: "phone", take: "play", from: { zoom: 1.04 } },
      { say: "कौन से सुराग़ पर पहचाना? *1, 2 या 3* लिखिए।", show: "end", path: "/play", choices: ["1", "2", "3"] },
    ],
    fine: (s) => (s.show === "count" ? "ITC के नतीजे, जुलाई से सितंबर 2026" : ""),
  },
  tcs: {
    shots: [
      { say: "6 साल। और यह शेयर बढ़ा सिर्फ़ *तीन रुपये!*", show: "count", hook: true, look: "red", value: 3, before: "+₹", under: "6 साल में दाम इतना बढ़ा" },
      { say: "नाम सुनिए। *TCS!* सितंबर 2020 में ₹2,503। आज *₹2,506*।", show: "line", title: "TCS का शेयर", points: lines.tcs, from: "16 सितंबर 2020", to: "1 जनवरी 2027", pct: pct(T.a, T.b) },
      { say: "बीच में *₹4,553* तक भी गया। जिसने वहाँ ख़रीदा, उसके ₹1 लाख के बचे *₹55 हज़ार*।", show: "piles", look: "sun", rows: [{ name: "30 अगस्त 2024 को लिया", from: 1e5, to: lakh(T.top, T.b) }] },
      { say: "कंपनी ख़राब नहीं है। *क़र्ज़ न के बराबर*। *₹524 डिविडेंड* भी दिया। पर मुनाफ़ा साल में *सिर्फ़ 5%* बढ़ा।", show: "tags", items: ["क़र्ज़ न के बराबर", "₹524 डिविडेंड मिला", "मुनाफ़ा 5% सालाना"], sign: "", look: "blue" },
      { say: "*अच्छी कंपनी* और *अच्छा दाम*, दो अलग बातें हैं।", show: "title", look: "mint" },
      { say: "आपके पास *TCS है?* हाँ या ना, नीचे लिखिए।", show: "end", path: "/stock/TCS", choices: ["हाँ", "ना"] },
    ],
    fine: (s) => (s.show === "tags" ? "bazaardots.app। डिविडेंड अक्टूबर 2020 से, मुनाफ़ा पिछले तीन साल" : `NSE के बंद भाव, ${shown}। डिविडेंड अलग`),
  },
};

const [outDir = "marketing-out/hooks-hi", name = "duel"] = process.argv.slice(2), film = FILMS[name];
if (!film) throw new Error(`no video called ${name}: ${Object.keys(FILMS).join(", ")}`);
const bad = film.shots.flatMap((s) => unreadable(plainSay(s.say)));
if (bad.length) throw new Error(`the voice cannot read: ${bad.join(", ")}`);
fs.mkdirSync(outDir, { recursive: true });
const takes: Takes = film.tour ? await photograph(film.tour, { baseUrl: SITE }) : { pages: {}, facts: {}, missing: [] };
const peek = process.argv.indexOf("--peek");
if (peek > 0) {
  for (const s of film.shots) console.log("says:", soundsHindi(plainSay(s.say)).join(" "));
  const tl = layOut(film.shots, speak(film.shots.map((s) => plainSay(s.say)), { dir: outDir, lang: "hi" }), seedOf(`${date}${name}`), () => 6, film.over);
  console.log("seconds", tl.seconds.toFixed(1), "cuts", tl.scenes.map((s) => s.at.toFixed(1)).join(" "));
  const times = process.argv[peek + 1] === "scenes" ? tl.scenes.flatMap((s) => [s.at + (s.until - s.at) * 0.45, s.at + (s.until - s.at) * 0.88]) : process.argv[peek + 1].split(",").map(Number);
  const browser = await chromium.launch(process.platform === "win32" ? { channel: "msedge" } : {});
  const page = await openStage(browser, tl, takes, { date, site: "bazaardots.app", sound: true, lang: "hi", over: film.over, fine: film.fine });
  page.on("pageerror", (e) => console.log("error on the stage:", e.message));
  for (const [i, t] of times.entries()) { await page.evaluate((x) => (window as unknown as { seek: (t: number) => void }).seek(x), t); await page.screenshot({ path: path.join(outDir, `${name}-${String(i).padStart(2, "0")}.jpg`), type: "jpeg", quality: 88 }); }
  await browser.close();
} else {
  const f = await makeFilm({ shots: film.shots, takes, date, site: "bazaardots.app", outDir, name, lang: "hi", over: film.over, log: (m) => console.log(`[${name}]`, m), fine: (_, s) => film.fine(s) });
  console.log(`[${name}]`, { mp4: f.mp4 && path.basename(f.mp4), seconds: f.seconds, voice: f.voice, cover: f.cover, notes: f.notes });
}
