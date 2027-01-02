// Two samples in Hindi for the founder to watch: an upright one of half a minute and a normal
// one of two minutes. Nothing here posts anything or needs a key.
import fs from "node:fs";
import path from "node:path";
import { makeFilm } from "../../lib/marketing/film";
import { unreadable } from "../../lib/marketing/hindi";
import { photograph, type Step } from "../../lib/marketing/takes";
import { plainSay, type Shot } from "../../lib/marketing/timeline";

const SITE = "https://bazaardots.app", date = "2027-01-02", outDir = process.argv[2] ?? "marketing-out/sample-hi";
// NSE closes, as the site shows them: 29, 30 and 31 December 2026 and 1 January 2027.
const C = { start: 104.98, top: 470.1, d29: 379.3, d30: 292.05, d31: 198.15, now: 210.21 };
const pct = (a: number, b: number) => (b / a - 1) * 100;
const closes: number[] = JSON.parse(fs.readFileSync("scripts/marketing/sample-hi.json", "utf8"));
const rise = closes.slice(0, closes.indexOf(Math.max(...closes)) + 1);
const check = (said: number, real: number, room = 0.6) => { if (Math.abs(said - real) > room) throw new Error(`the script says ${said}, the prices say ${real.toFixed(2)}`); };
check(48, -pct(C.d29, C.d31)); check(52, (C.d31 / C.d29) * 100); check(23, -pct(C.d29, C.d30)); check(32, -pct(C.d30, C.d31)); check(6, pct(C.d31, C.now)); check(470, Math.max(...closes)); check(105, closes[0]); check(200, (C.now / C.start) * 100, 2); check(45, (C.now / C.top) * 100, 1);

const days: Shot = { say: "", show: "bars", title: "एक-एक दिन में कितना बदला", rows: [{ name: "30 दिसंबर", value: pct(C.d29, C.d30) }, { name: "31 दिसंबर", value: pct(C.d30, C.d31) }, { name: "1 जनवरी", value: pct(C.d31, C.now) }] };
const short: Shot[] = [
  { say: "Cupid का शेयर दो दिन में *लगभग आधा!* आख़िर हुआ क्या?", show: "title", big: { value: 48, digits: 0, unit: "%", tone: "down" } },
  { ...days, say: "30 दिसंबर को *23%* गिरा। अगले दिन *32% और*। ₹1 लाख के बचे *₹52 हज़ार*।" },
  { say: "कंपनी ने कोई एक वजह नहीं बताई। लोग तीन गिना रहे हैं। पहली, *गिरने पर दाँव*। दूसरी, *बहुत ऊँचा दाम*। तीसरी, *उधार के पैसे*।", show: "tags", items: ["गिरने पर दाँव", "बहुत ऊँचा दाम", "उधार के पैसे"], sign: "" },
  { say: "दाम इतना ऊँचा, कि ₹1 के सालाना मुनाफ़े के लिए लोग *₹168* दे रहे हैं। ऐसी दूसरी कंपनियों में, ₹34।", show: "cards", take: "page", marks: ["price"] },
  { say: "ऐसी जाँच हर कंपनी की *मुफ़्त* में देखिए। आपके पास *कौन सा शेयर* है? नीचे लिखिए।", show: "end", path: "/stock/CUPID" },
];
const long: Shot[] = [
  { say: "Cupid का शेयर। दो दिन। और *₹1 लाख* के बचे सिर्फ़ *₹52 हज़ार!*", show: "title", big: { value: 48, digits: 0, unit: "%", tone: "down" } },
  { say: "आख़िर हुआ क्या? और इससे हम *क्या सीख सकते हैं?* दो मिनट में समझते हैं।", show: "title", sign: "?", look: "sun" },
  { say: "साल की शुरुआत में यह शेयर ₹105 का था। 10 दिसंबर को *₹470* का हो गया। यानी *चार गुना* से भी ज़्यादा।", show: "line", title: "Cupid का दाम", points: rise, from: "1 जनवरी 2026", to: "10 दिसंबर", pct: pct(rise[0], rise[rise.length - 1]) },
  { ...days, say: "फिर आया 30 दिसंबर। एक ही दिन में *23% नीचे*। अगले दिन *32% और*। 1 जनवरी को थोड़ा संभला, 6% ऊपर।", reveal: true },
  { say: "तो क्या कंपनी का *धंधा* बिगड़ गया? ऐसा दिखता तो नहीं। तीन साल से मुनाफ़ा हर साल औसतन *51%* बढ़ा है।", show: "cards", take: "page", marks: ["grow"] },
  { say: "और कंपनी को उम्मीद है कि पिछली तिमाही में उसकी बिक्री *₹281 करोड़* से ऊपर रही। यह उसका अब तक का सबसे बड़ा आँकड़ा होगा।", show: "count", value: 281, before: "₹", after: " करोड़", under: "तिमाही बिक्री, कंपनी का अनुमान" },
  { say: "गिरावट की कोई एक वजह कंपनी ने नहीं बताई है। बाज़ार के लोग *तीन बातें* गिना रहे हैं।", show: "title", sign: "3", look: "paper", reveal: true },
  { say: "पहली बात। 30 दिसंबर से इसमें *F&O* शुरू हुआ। अब लोग इसके *गिरने पर भी* दाँव लगा सकते हैं। और ऐसे शेयरों में रोज़ की *पक्की सीमा* नहीं होती।", show: "tags", items: ["F&O शुरू", "गिरने पर भी दाँव", "पक्की सीमा नहीं"], sign: "" },
  { say: "दूसरी बात, *ऊँचा दाम*। कंपनी के ₹1 के सालाना मुनाफ़े के लिए, लोग आज भी *₹168* दे रहे हैं।", show: "count", value: 168, before: "₹", under: "₹1 के सालाना मुनाफ़े का दाम" },
  { say: "ऐसी दूसरी कंपनियों में यह *₹34* है। जितना ऊँचा दाम, उतनी ऊँची *उम्मीद*। उम्मीद ज़रा डगमगाई, तो गिरावट भी तेज़।", show: "cards", take: "page", marks: ["price"] },
  { say: "तीसरी बात, *उधार*। जिन्होंने उधार के पैसों से शेयर लिए थे, दाम गिरने पर उन्हें *बेचना पड़ता है*। और उससे दाम *और गिरता है*।", show: "tags", items: ["उधार से ख़रीदा", "बेचना पड़ा", "दाम और गिरा"], sign: "" },
  { say: "अब देखिए, *कब ख़रीदा*, इससे कितना फ़र्क़ पड़ा। साल की शुरुआत में लिया, तो पैसा अब भी *दोगुना* है। 10 दिसंबर को लिया, तो *आधे से भी कम*।", show: "bars", title: "1 जनवरी 2027 तक", rows: [{ name: "1 जनवरी 2026", value: pct(C.start, C.now) }, { name: "10 दिसंबर", value: pct(C.top, C.now) }] },
  { say: "आगे क्या होगा, यह *कोई नहीं जानता*। लेकिन किसी भी शेयर में *तीन चीज़ें* देखी जा सकती हैं।", show: "title", sign: "3", look: "sun" },
  { say: "मुनाफ़ा *नक़द में* मिला या नहीं। दाम *कितना ऊँचा* है। और वह अपने शिखर से *कितना नीचे* है।", show: "cards", take: "page", marks: ["look"] },
  { say: "यह सब Bazaardots पर *हर कंपनी* के पेज पर मिलता है। मुफ़्त, और बिना लॉगिन के।", show: "phone", take: "page", from: { zoom: 1.02 }, moves: [{ at: 0.3, to: { mark: "grow", zoom: 1.1 } }, { at: 0.62, to: { mark: "price", zoom: 1.1 } }] },
  { say: "इस पेज का *लिंक नीचे* डिस्क्रिप्शन में है। अगली कहानी *कौन से शेयर* की हो? नीचे लिखिए।", show: "end", path: "/stock/CUPID" },
];
const bad = [...short, ...long].flatMap((s) => unreadable(plainSay(s.say)));
if (bad.length) throw new Error(`the voice cannot read: ${bad.join(", ")}`);

const tour: Step[] = [{ do: "goto", path: "/stock/CUPID" }, { do: "wait", ms: 2500 }, { do: "take", as: "page", tall: 3000, marks: { grow: { text: /^Is the business growing\?$/, card: true }, price: { text: /^Is the price high\?$/, card: true }, look: { text: /^Worth a closer look$/, card: true } }, facts: { price: /₹210\.21/, pe: /P\/E 168 against 34/, cash: /only 23% of its profit as cash/, grew: /profit grew 51% a year/ } }];
fs.mkdirSync(outDir, { recursive: true });
const takes = await photograph(tour, { baseUrl: SITE });
console.log("read off the page:", takes.facts, takes.missing.length ? `NOT FOUND: ${takes.missing.join(", ")}` : "all found");
const which = process.argv[3] ?? "both";
for (const [name, shots, wide] of [["hindi-short", short, false], ["hindi-long", long, true]] as const) {
  if (which !== "both" && !name.endsWith(which)) continue;
  const f = await makeFilm({ shots, takes, date, site: "bazaardots.app", outDir, name, lang: "hi", wide, log: (m) => console.log(`[${name}]`, m), fine: (show, s) => (["bars", "line"].includes(show) ? "NSE के बंद भाव, 1 जनवरी 2027 तक" : show === "count" && s.show === "count" && s.value === 281 ? "कंपनी ने 31 दिसंबर 2026 को बताया" : ["cards", "phone", "count"].includes(show) ? "bazaardots.app, 2 जनवरी 2027" : "") });
  console.log(`[${name}]`, { mp4: f.mp4 && path.basename(f.mp4), seconds: f.seconds, voice: f.voice, notes: f.notes });
}
