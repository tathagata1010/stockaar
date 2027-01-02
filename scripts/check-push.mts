// Notifications on phones and computers: which addresses our server will send to, what a message
// says, that a browser can open it and nobody else's message gets through, and that the alert job
// sends one to every device beside the email. Nothing leaves this computer.
// Run: npx tsx scripts/check-push.mts
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import { createRequire } from "node:module";
import path from "node:path";
import { generateVAPIDKeys } from "web-push";
import { phoneOf } from "../lib/install";
import { deviceName, MAX_DEVICES, pushAddress } from "../lib/push/address";
import { canPush } from "../lib/push/can";
import { alertNote, helloNote } from "../lib/push/words";
import { startFakeSupabase } from "./fake-supabase.mts";

// --- addresses our server may send to -----------------------------------------------------------
const GOOD = [
  "https://fcm.googleapis.com/fcm/send/abc:def-_1", "https://jmt17.google.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/gAAA",
  "https://web.push.apple.com/QGuQ", "https://wns2-pn1p.notify.windows.com/w/?token=BQYA%2fx",
];
for (const u of GOOD) assert.equal(pushAddress(u)?.href, u, u);
for (const u of [
  "", "nonsense", "https://evil.test/", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://a:b@fcm.googleapis.com/x", "https://fcm.googleapis.com@evil.test/x",
  "https://evil.test/#fcm.googleapis.com", "https://evil.test/?https://fcm.googleapis.com/", "https://evil.test\\@fcm.googleapis.com/", "https://fcm.googleapis.com\\.evil.test/x", "https://fcm.googleapis.com.evil.test/x", "https://fcm.googleapis.com./x",
  "https://evilnotify.windows.com/x", "https://notify.windows.com.evil.test/", "https://push.apple.com.evil.test/", "https://xfcm.googleapis.com/", "https://storage.googleapis.com/x", "https://fcm.googleapis.com/x#y",
  "https://FCM.googleapis.com/x", " https://fcm.googleapis.com/x", "https://fcm.googleapis.com/\tx", "https://fcm.googleapis.com/a/../b", "https://127.0.0.1/", "https://[::1]/", "https://169.254.169.254/latest/", "file:///etc/passwd", "javascript:alert(1)", `${GOOD[0]}${"x".repeat(1000)}`,
]) assert.equal(pushAddress(u), null, `refused: ${u.slice(0, 80)}`);

// --- which device is which, and what to offer on it ---------------------------------------------
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1", PIXEL = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36", PC = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
for (const [ua, name] of [[IPHONE, "iPhone"], [PIXEL, "Chrome on Android"], [PIXEL.replace("Chrome", "SamsungBrowser/29.0 Chrome"), "Samsung Internet on Android"], [`${PC} Edg/143.0`, "Edge on Windows"], [PC, "Chrome on Windows"], ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15", "Safari on Mac"], ["Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0", "Firefox on Linux"], ["", "A browser"], ["<script>".repeat(99), "A browser"]]) assert.equal(deviceName(ua), name);
const phone = phoneOf(IPHONE, 5), droid = phoneOf(PIXEL, 5), pc = phoneOf(PC), can = (p: Parameters<typeof canPush>[0]) => canPush(p);
assert.equal(can({ phone, installed: false, able: false, permission: null }), "home", "an iPhone says to add it to the home screen first");
assert.equal(can({ phone: phoneOf(`${IPHONE} Instagram`, 5), installed: false, able: false, permission: null }), "home");
assert.equal(can({ phone, installed: true, able: true, permission: "default" }), "ask");
assert.equal(can({ phone, installed: true, able: false, permission: null }), "old");
for (const p of [droid, pc]) { assert.equal(can({ phone: p, installed: false, able: true, permission: "default" }), "ask"); assert.equal(can({ phone: p, installed: false, able: true, permission: "granted" }), "ask"); assert.equal(can({ phone: p, installed: false, able: true, permission: "denied" }), "blocked"); }
assert.equal(can({ phone: phoneOf(`${PIXEL} [FBAN/FB4A;FBAV/500]`, 5), installed: false, able: false, permission: null }), "elsewhere");
assert.equal(can({ phone: pc, installed: false, able: false, permission: null }), "never");

// --- what it says -------------------------------------------------------------------------------
const snapshot = { price: 4012.4, changePct: 1.23, volume: 2400, avg20dVolume: 1000 }, of = { id: "a", symbol: "TCS", snapshot, triggers: { price: { condition: "above" as const, target: 4000 }, move: { pctAbs: 1 } } };
const says = (kinds: Parameters<typeof alertNote>[0]["kinds"], more: object = {}) => { const n = alertNote({ ...of, kinds, ...more }); return [n.title, n.body]; };
assert.deepEqual(says(["price"]), ["TCS is above ₹4,000", "₹4,012.4 at the last check, up 1.2% today."]);
assert.deepEqual(says(["price"], { triggers: { price: { condition: "below", target: 4100 } }, snapshot: { price: 4012.4, changePct: -0.01 } }), ["TCS is below ₹4,100", "₹4,012.4 at the last check, no change today."]);
assert.deepEqual(says(["move"], { snapshot: { price: 3800, changePct: -5.24 } }), ["TCS is down 5.2% today", "₹3,800 at the last check."]);
assert.deepEqual(says(["volume", "news"]), ["Heavy trading in TCS", "2.4 times the usual number of shares. ₹4,012.4 at the last check, up 1.2% today. Also: news."]);
assert.deepEqual(says(["news"], { news: { title: "TCS wins a  ten-year contract", publisher: "Mint" } }), ["TCS is in the news", "TCS wins a ten-year contract"]);
assert.deepEqual(says(["filing"], { filing: { subject: "Buyback", summary: "The board approved a buyback of ₹18,000 crore." } }), ["New filing from TCS", "The board approved a buyback of ₹18,000 crore."]);
assert.deepEqual(says(["filing"], { filing: { subject: "Buyback" }, filings: 3 }), ["3 new filings from TCS", "Buyback"], "a night's worth comes as one, and says so");
// Nobody else's urging is passed on as ours.
for (const title of ["Buy TCS, target ₹5,000: broker", "Should you sell TCS now?", "Analysts recommend TCS", "TCS: buying opportunity", "TCS price target raised", "Three multibagger picks", "Stop-loss for TCS"]) assert.deepEqual(says(["news"], { news: { title, publisher: "Mint" } }), ["TCS is in the news", "A new headline from Mint."], title);
assert.equal(says(["filing"], { filing: { subject: "Press release", summary: "Recommended as a buy by the chairman" } })[1], "Press release");
assert.equal(alertNote({ ...of, symbol: "M&M", kinds: ["price"] }).to, "/stock/M%26M");
// On the phone a price may take the place of an older price, never of this morning's unread news. The services keep 32 letters of a tag.
const [tagPrice, tagMove, tagNews, tagFiling] = (["price", "move", "news", "filing"] as const).map((k) => alertNote({ ...of, id: "1b4e28ba-2fa1-41d2-883f-0016d3cca427", kinds: [k] }).tag.replace(/[^A-Za-z0-9]/g, "").slice(0, 32));
assert(tagPrice === tagMove && tagNews === tagFiling && tagPrice !== tagNews);
const long = alertNote({ ...of, kinds: ["filing", "price", "move", "volume", "news"], filing: { subject: "x", summary: "word ".repeat(500) } });
assert(long.body.length < 260 && Buffer.byteLength(JSON.stringify(long)) < 2_000, "short enough to read at a glance, and well under what the services take");

// --- sealing one and opening it the way a browser does (RFC 8291, RFC 8188) ---------------------
const keys = generateVAPIDKeys();
Object.assign(process.env, { NEXT_PUBLIC_SITE_URL: "https://site.test", VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey });
const { pushTo, pushToPerson, pushKeys } = await import("../lib/push/send");
function browser(endpoint: string) {
  const own = createECDH("prime256v1"), secret = randomBytes(16);
  const p256dh = own.generateKeys().toString("base64url");
  return {
    device: { endpoint, p256dh, auth: secret.toString("base64url") },
    open(body: Buffer) {
      const salt = body.subarray(0, 16), idLength = body[20], theirs = body.subarray(21, 21 + idLength), sealed = body.subarray(21 + idLength);
      const ikm = Buffer.from(hkdfSync("sha256", own.computeSecret(theirs), secret, Buffer.concat([Buffer.from("WebPush: info\0"), own.getPublicKey(), theirs]), 32));
      const key = Buffer.from(hkdfSync("sha256", ikm, salt, "Content-Encoding: aes128gcm\0", 16)), nonce = Buffer.from(hkdfSync("sha256", ikm, salt, "Content-Encoding: nonce\0", 12));
      const d = createDecipheriv("aes-128-gcm", key, nonce);
      d.setAuthTag(sealed.subarray(-16));
      const text = Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]);
      return JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString());
    },
  };
}
type Posted = { to: URL; headers: Record<string, string>; body: Buffer };
const posted: Posted[] = [], post = (status: number | Error) => async (to: URL, headers: Record<string, string>, body: Uint8Array) => { posted.push({ to, headers, body: Buffer.from(body) }); if (status instanceof Error) throw status; return status; };
const mine = browser(GOOD[0]), hello = helloNote();
assert.equal(await pushTo(mine.device, { ...hello, tag: "1b4e28ba-2fa1-41d2-883f-0016d3cca427" }, post(201)), "sent");
const [sent] = posted.splice(0);
assert.equal(sent.to.href, GOOD[0]);
assert.deepEqual(mine.open(sent.body), { ...hello, tag: "1b4e28ba-2fa1-41d2-883f-0016d3cca427" }, "the browser it was meant for can read it");
assert.throws(() => browser(GOOD[0]).open(sent.body), "another cannot");
assert(!sent.body.includes("Notifications"), "and neither can the service in between");
assert.deepEqual([sent.headers.TTL, sent.headers.Urgency, sent.headers.Topic, sent.headers["Content-Encoding"]], ["21600", "high", "1b4e28ba2fa141d2883f0016d3cca427", "aes128gcm"]);
const [, jwt, k] = sent.headers.Authorization.match(/^vapid t=([^,]+), ?k=(.+)$/)!, [head, claims, signature] = jwt.split("."), raw = Buffer.from(k, "base64url");
assert.equal(k, keys.publicKey);
assert(verify("sha256", Buffer.from(`${head}.${claims}`), { key: createPublicKey({ key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") }, format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")), "signed with our key");
const claim = JSON.parse(Buffer.from(claims, "base64url").toString());
assert.deepEqual([claim.aud, claim.sub], ["https://fcm.googleapis.com", "https://site.test"]);
assert(claim.exp * 1000 - Date.now() <= 24 * 3_600_000, "services refuse a signature that lasts longer than a day");

const quiet = console.error, logged: string[] = [];
console.error = (...a: unknown[]) => { logged.push(a.join(" ")); if (process.env.SHOW) quiet(...a); };
for (const [status, how] of [[200, "sent"], [404, "gone"], [410, "gone"], [403, "failed"], [429, "failed"], [500, "failed"], [302, "failed"], [new Error("no answer"), "failed"]] as const) assert.equal(await pushTo(mine.device, hello, post(status)), how, String(status));
posted.length = 0;
for (const endpoint of ["https://169.254.169.254/latest/meta-data/", "https://evil.test/x", "http://fcm.googleapis.com/x"]) assert.equal(await pushTo({ ...mine.device, endpoint }, hello, post(201)), "failed", "an address put straight into the database is checked too");
assert.equal(posted.length, 0, "and never called");
assert.equal(await pushTo({ ...mine.device, p256dh: "A".repeat(87) }, hello, post(201)), "failed", "a made-up key harms nobody");

// --- to everyone's own devices, and the job that does it -----------------------------------------
(globalThis as { WebSocket?: unknown }).WebSocket ??= class {};
const fake = await startFakeSupabase();
for (const name of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "GROQ_API_KEY", "NVIDIA_API_KEY", "VERCEL"]) delete process.env[name];
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: fake.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: fake.anonKey, SUPABASE_SERVICE_ROLE_KEY: fake.serviceKey, CRON_SECRET: "job", RESEND_API_KEY: "test" });
const { createClient } = await import("@supabase/supabase-js");
const admin = createClient(fake.url, fake.serviceKey, { auth: { persistSession: false } });
const ann = await fake.addAccount("ann@example.test", null), ben = await fake.addAccount("ben@example.test", null);
const [annPhone, annLaptop, benPhone] = ["ann-phone", "ann-laptop", "ben-phone"].map((n) => browser(`https://fcm.googleapis.com/fcm/send/${n}`));
const add = (who: string, { device: d }: ReturnType<typeof browser>) => fake.db.query("insert into public.push_devices (user_id, name, endpoint, p256dh, auth) values ($1, 'x', $2, $3, $4)", [who, d.endpoint, d.p256dh, d.auth]);
const left = async () => (await fake.db.query<{ endpoint: string }>("select endpoint from public.push_devices order by endpoint")).rows.map((r) => r.endpoint.split("/").at(-1));
await add(ann.id, annPhone); await add(ann.id, annLaptop); await add(ben.id, benPhone);
assert.equal(await pushToPerson(admin, ann.id, hello, async (to) => (to.href.endsWith("laptop") ? 410 : 201)), 1);
assert.deepEqual(await left(), ["ann-phone", "ben-phone"], "a device its service reports as gone is forgotten, and only that one");
assert.equal(await pushToPerson(admin, ann.id, hello, async () => 500), 0);
assert.deepEqual(await left(), ["ann-phone", "ben-phone"], "a bad moment at the service forgets nobody");

// The job itself, at eleven on a trading day, with a price for one company and a stand-in for the network.
const require = createRequire(import.meta.url), RealDate = Date, shift = RealDate.UTC(2027, 0, 4, 5, 30) - RealDate.now();
globalThis.Date = class extends RealDate { constructor(...a: unknown[]) { super(...((a.length ? a : [RealDate.now() + shift]) as [number])); } static now() { return RealDate.now() + shift; } } as DateConstructor;
const file = path.resolve("lib/upstox.ts");
require.cache[file] = { id: file, filename: file, loaded: true, exports: { getQuotes: async () => [{ symbol: "TCS", exchange: "NSE", lastPrice: 4012.4, changePct: 1.23, volume: 1 }], getQuote: async () => null }, children: [], paths: [] } as unknown as NodeJS.Module;
const emails: { to: string }[] = [], net = globalThis.fetch;
let mailWorks = true;
globalThis.fetch = (async (u: RequestInfo | URL, o?: RequestInit) => {
  const at = String(u instanceof Request ? u.url : u);
  if (at.startsWith("https://api.resend.com")) { if (mailWorks) emails.push(JSON.parse(String(o?.body))); return new Response("{}", { status: mailWorks ? 200 : 500 }); }
  const person = at.match(/\/auth\/v1\/admin\/users\/(.+)$/)?.[1];
  if (person) return Response.json({ id: person, email: fake.accounts.get(person)!.email });
  if (at.startsWith(fake.url)) return net(u, o);
  throw new Error(`the test may not call ${at}`);
}) as typeof fetch;
const rung: { path: string; body: Buffer }[] = [];
https.request = ((url: URL, _o: unknown, answer: (r: unknown) => void) => ({ on() { return this; }, end(body: Buffer) { rung.push({ path: url.href.split("/").at(-1)!, body: Buffer.from(body) }); setImmediate(() => answer({ statusCode: 201, destroy() {} })); } })) as unknown as typeof https.request;

const set = async (who: string, condition: string, target: number) => (await fake.db.query<{ id: string }>("insert into public.alerts (user_id, symbol, label, triggers) values ($1, 'TCS', 'my private note', $2) returning id", [who, JSON.stringify({ price: { condition, target } })])).rows[0].id;
const annAlert = await set(ann.id, "above", 4000), benAlert = await set(ben.id, "below", 3000);
const { GET } = require(path.resolve("app/api/cron/check-alerts/route.ts")), job = async () => (await GET(new Request("https://site.test/api/cron/check-alerts", { headers: { authorization: "Bearer job" } }))).json();
assert.deepEqual(await job(), { ok: true, marketOpen: true, checked: 2, triggered: 1, emailed: 1, pushed: 1 });
assert.deepEqual(emails.map((e) => e.to), ["ann@example.test"], "the email goes as it always did");
assert.deepEqual(rung.map((r) => r.path), ["ann-phone"], "and her phone rings, not his");
assert.deepEqual(annPhone.open(rung[0].body), { title: "TCS is above ₹4,000", body: "₹4,012.4 at the last check, up 1.2% today.", to: "/stock/TCS", tag: annAlert });
assert.deepEqual(await job(), { ok: true, marketOpen: true, checked: 2, triggered: 1, emailed: 0, pushed: 0 }, "not again within six hours");
// The email service is down: the phone still hears of it, once.
mailWorks = false;
await fake.db.query("update public.alerts set triggers = $2 where id = $1", [benAlert, JSON.stringify({ price: { condition: "above", target: 4000 } })]);
await job(); await job();
assert.deepEqual(rung.map((r) => r.path), ["ann-phone", "ben-phone"]);
assert.equal((await fake.db.query("select 1 from public.alert_notifications where alert_id = $1 and not suppressed", [benAlert])).rows.length, 1, "and the page says it was sent");
for (const k of Object.keys(process.env).filter((k) => k.startsWith("VAPID"))) delete process.env[k];
assert.equal(pushKeys(), null);
assert.equal(await pushToPerson(admin, ann.id, hello), 0, "without keys nothing is sent, and the job goes on");
globalThis.Date = RealDate; globalThis.fetch = net;
await fake.close();
console.error = quiet;
assert(!logged.some((l) => /fcm\/send|ann-|ben-/.test(l)), "no address is written to the log");

// --- what the browser does with it ---------------------------------------------------------------
type Handler = (e: object) => void;
const on: Record<string, Handler> = {}, shown: { title: string; options: { body: string; tag?: string; data: { to?: string } } }[] = [], opened: string[] = [];
let windows: { url: string; focus: () => void }[] = [];
const self = { location: { origin: "https://site.test" }, addEventListener: (name: string, f: Handler) => { on[name] = f; }, registration: { showNotification: async (title: string, options: never) => { shown.push({ title, options }); } }, clients: { matchAll: async () => windows, openWindow: async (u: string) => { opened.push(u); } } };
new Function("self", "caches", fs.readFileSync("public/sw.js", "utf8"))(self, {});
const event = async (name: string, e: object) => { let work: Promise<unknown> = Promise.resolve(); on[name]({ ...e, waitUntil: (p: Promise<unknown>) => { work = p; } }); await work; };
await event("push", { data: { json: () => alertNote({ ...of, kinds: ["price"] }) } });
assert.deepEqual([shown[0].title, shown[0].options.tag, shown[0].options.data.to], ["TCS is above ₹4,000", "a", "/stock/TCS"]);
await event("push", { data: null });
assert.equal(shown[1].title, "One of your alerts went off", "something is always shown, or the browser takes the right away");
const tap = (to?: string) => event("notificationclick", { notification: { close() {}, data: { to } } });
await tap("/stock/M%26M"); await tap("https://evil.test/"); await tap("//evil.test/"); await tap();
assert.deepEqual(opened, ["https://site.test/stock/M%26M", "https://site.test/alerts", "https://site.test/alerts", "https://site.test/alerts"], "one tap opens the company, and never another site");
let front = 0;
windows = [{ url: "https://site.test/stock/TCS#news", focus: () => { front++; } }];
await tap("/stock/TCS");
assert.deepEqual([front, opened.length], [1, 4], "a page that is open already comes to the front");

// --- asked only after a tap ----------------------------------------------------------------------
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));
const all = ["app", "components", "lib"].flatMap(walk), has = (what: RegExp) => all.filter((f) => what.test(fs.readFileSync(f, "utf8")));
assert.deepEqual(has(/requestPermission/), ["lib/push/browser.ts"]);
assert.deepEqual(has(/\bturnOn\(/), ["components/alerts/PhoneAlerts.tsx", "lib/push/browser.ts"]);
assert.match(fs.readFileSync("components/alerts/PhoneAlerts.tsx", "utf8"), /onClick=\{on\}/);
assert(MAX_DEVICES >= 3);
console.log("push checks ok");
process.exit(0);
