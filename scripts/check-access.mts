// Runs the real login actions, pages' guard and personal APIs the way the live site does (as
// "production"), against scripts/fake-supabase.mts: visitors, two people trying to reach each
// other's things, forged and ended sessions, other sites, redirects and guessing.
// Run: npx tsx scripts/check-access.mts
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { createECDH } from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import { createRequire } from "node:module";
import path from "node:path";
import { generateVAPIDKeys } from "web-push";
import { startFakeSupabase, totp } from "./fake-supabase.mts";

// Next.js brings this along on Node 20; Supabase wants to see it there, and never opens one here.
(globalThis as { WebSocket?: unknown }).WebSocket ??= class {};
const fake = await startFakeSupabase();
for (const k of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "VERCEL", "VERCEL_ENV", "CRON_SECRET"]) delete process.env[k];
Object.assign(process.env, { NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: fake.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: fake.anonKey, SUPABASE_SERVICE_ROLE_KEY: fake.serviceKey, NEXT_PUBLIC_SITE_URL: "https://site.test" });

// The pauses that hide whether an email has an account are real seconds; here they pass at once.
const wait = globalThis.setTimeout, pauses: number[] = [];
globalThis.setTimeout = ((f: () => void, ms?: number, ...a: unknown[]) => { if ((ms ?? 0) >= 500 && (ms ?? 0) <= 1500) { pauses.push(ms!); return wait(f, 60, ...a as []); } return wait(f, ms, ...a as []); }) as typeof setTimeout;
const net = globalThis.fetch;
globalThis.fetch = ((u: RequestInfo | URL, o?: RequestInit) => (String(u).startsWith("https://api.pwnedpasswords.com") ? Promise.resolve(new Response("")) : String(u instanceof Request ? u.url : u).startsWith(fake.url) ? net(u, o) : Promise.reject(new Error(`the test may not call ${u}`)))) as typeof fetch;
const quiet = console.error;
console.error = () => {};

// --- a browser, as the server sees it ---
type Jar = Map<string, string>;
type Sent = { name: string; value: string; options: Record<string, unknown> };
const ctx = new AsyncLocalStorage<{ jar: Jar; headers: Headers; sent: Sent[] }>();
const require = createRequire(import.meta.url);
const stub = (name: string, exports: object) => { const file = require.resolve(name); require.cache[file] = { id: file, filename: file, loaded: true, exports, children: [], paths: [] } as unknown as NodeJS.Module; };
stub("next/headers", {
  cookies: async () => {
    const c = ctx.getStore()!;
    return {
      getAll: () => [...c.jar].map(([name, value]) => ({ name, value })),
      get: (name: string) => (c.jar.has(name) ? { name, value: c.jar.get(name) } : undefined),
      set: (name: string, value: string, options: Record<string, unknown> = {}) => { c.sent.push({ name, value, options }); if (value && options.maxAge !== 0) c.jar.set(name, value); else c.jar.delete(name); },
    };
  },
  headers: async () => ctx.getStore()!.headers,
});
stub("next/cache", { revalidatePath: () => {} });
const { NextRequest, NextResponse } = require("next/server") as typeof import("next/server");
stub("next/server", { NextRequest, NextResponse, after: (f: () => unknown) => void f() });
const load = (file: string) => require(path.resolve(file));

let nextIp = 1;
class Browser {
  jar: Jar = new Map(); sent: Sent[] = []; ip = `203.0.113.${nextIp++}`;
  run<T>(f: () => Promise<T>, headers: Record<string, string> = {}): Promise<T> {
    this.sent = [];
    return ctx.run({ jar: this.jar, headers: new Headers({ "x-forwarded-for": this.ip, host: "site.test", ...headers }), sent: this.sent }, f);
  }
  /** Sends a form to a server action. Gives back what it answered, or where it led. */
  async form(action: (prev: null, form: FormData) => Promise<unknown>, fields: Record<string, string>): Promise<{ to?: string; error?: string; [k: string]: unknown }> {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    return this.run(() => action(null, form)).then((r) => (r ?? {}) as object, (e: { digest?: string }) => { const to = e.digest?.startsWith("NEXT_REDIRECT") ? e.digest.split(";")[2] : null; if (!to) throw e; return { to }; });
  }
  async api(file: string, method: string, { body, id, headers, query = "" }: { body?: unknown; id?: string; headers?: Record<string, string>; query?: string } = {}): Promise<{ status: number; json: any }> {
    const h = { "x-forwarded-for": this.ip, host: "site.test", ...(headers ?? { "sec-fetch-site": "same-origin" }) };
    const req = new Request(`https://site.test/${file.replace(/^app\/|\/route\.ts$/g, "")}${query}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const res = await this.run(() => load(file)[method](req, { params: Promise.resolve({ id }) }) as Promise<Response>, h);
    const text = await res.text();
    return { status: res.status, json: text.startsWith("{") ? JSON.parse(text) : text };
  }
  async visit(url: string, headers: Record<string, string> = {}, method = "GET") {
    const req = new NextRequest(`https://site.test${url}`, { method, headers: { host: "site.test", cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "), ...headers } });
    const res = (await load("proxy.ts").proxy(req)) as InstanceType<typeof NextResponse>;
    for (const c of res.cookies.getAll()) if (c.value) this.jar.set(c.name, c.value); else this.jar.delete(c.name);
    return { status: res.status, to: res.headers.get("location")?.replace("https://site.test", ""), headers: res.headers };
  }
}
const auth = load("app/auth/actions.ts"), account = load("app/(app)/account/actions.ts");
const { TOO_MANY } = load("lib/auth/limits.ts");
const PASS = "a quiet morning walk", login = (b: Browser, email: string, password = PASS, next = "") => b.form(auth.signIn, { email, password, next });

// --- signing up -------------------------------------------------------------------------------
const alice = new Browser(), bob = new Browser(), stranger = new Browser();
const NEW = { email: "alice@example.test", password: PASS, consent: "on" };
assert.match((await alice.form(auth.signUp, { ...NEW, password: "short" })).error!, /at least 10/);
assert.match((await alice.form(auth.signUp, { ...NEW, consent: "" })).error!, /18 or older/);
assert.match((await alice.form(auth.signUp, { ...NEW, password: "qwertyuiop" })).error!, /leak/);
const first = await alice.form(auth.signUp, NEW);
assert.equal(first.to, "/auth/check-email");
assert.equal((await login(alice, NEW.email)).unconfirmed, true, "no way in before the email is confirmed");
assert.equal((await alice.api("app/api/me/route.ts", "GET")).json.data.email, null);
const mail = (type: string, to: string) => fake.outbox.filter((m) => m.type === type && m.to === to).at(-1)!;
assert.equal((await alice.form(auth.openEmailLink, { token_hash: mail("signup", NEW.email).token_hash, type: "email" })).to, "/watchlist");
assert.equal((await alice.api("app/api/me/route.ts", "GET")).json.data.email, NEW.email);

// The same page, in the same time, whether or not the address has an account.
pauses.length = 0;
const again = await stranger.form(auth.signUp, { ...NEW, password: "another long password" });
assert.deepEqual(again, first, "signing up twice looks like signing up once");
const before = fake.outbox.length;
assert.deepEqual(await stranger.form(auth.forgotPassword, { email: "nobody@example.test" }), await stranger.form(auth.forgotPassword, { email: NEW.email }));
assert.equal(fake.outbox.length, before + 1, "though only one was sent a link");
assert.deepEqual(await stranger.form(auth.resendConfirmation, { email: "nobody@example.test" }), await stranger.form(auth.resendConfirmation, { email: NEW.email }));
assert.deepEqual(new Set(pauses), new Set([1500]));
const wrong = await login(stranger, NEW.email, "not the password"), nobody = await login(stranger, "nobody@example.test", "not the password");
assert.equal(wrong.error, nobody.error, "a wrong password and an unknown email read the same");

// --- the cookie -------------------------------------------------------------------------------
await alice.run(() => auth.signOut());
await login(alice, NEW.email);
const session = alice.sent.filter((c) => c.name.startsWith("__Host-bd-session") && c.value);
assert(session.length > 0);
for (const { options } of session) assert.deepEqual([options.httpOnly, options.secure, options.sameSite, options.path, options.domain], [true, true, "lax", "/", undefined]);
const sign = alice.sent.find((c) => c.name === "__Host-bd-in" && c.value)!;
assert(!sign.options.httpOnly && !sign.value.includes("alice") && sign.value.length < 12, "the part scripts can read says nothing");

// --- visitors ---------------------------------------------------------------------------------
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : e.name === "route.ts" ? [`${dir}/${e.name}`] : []));
const personal = walk("app/api").filter((f) => /requireUser\(/.test(fs.readFileSync(f, "utf8"))), someId = "33333333-3333-4333-8333-333333333333";
const methods = (f: string) => [...fs.readFileSync(f, "utf8").matchAll(/export async function (GET|POST|PATCH|PUT|DELETE)/g)].map((m) => m[1]);
let doors = 0;
for (const f of personal) for (const m of methods(f)) {
  const body = m === "GET" ? undefined : { confirm: "DELETE", symbol: "TCS", message: "hi", triggers: { news: { enabled: true } } };
  assert.equal((await new Browser().api(f, m, { body, id: someId })).status, 401, `${m} ${f} without an account`);
  const forged = new Browser();
  const claims = Buffer.from(JSON.stringify({ sub: [...fake.accounts.keys()][0], exp: 4e9, aal: "aal2", role: "authenticated" })).toString("base64url");
  forged.jar.set("__Host-bd-session", `base64-${Buffer.from(JSON.stringify({ access_token: `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url")}.${claims}.bm90LXNpZ25lZA`, refresh_token: "x", expires_at: 4e9, expires_in: 1e9, token_type: "bearer", user: { id: "x", email: NEW.email, email_confirmed_at: "2020-01-01" } })).toString("base64url")}`);
  assert.equal((await forged.api(f, m, { body, id: someId })).status, 401, `${m} ${f} with a made-up cookie`);
  doors++;
}
assert(doors >= 11, `${doors} personal doors tried`);
for (const p of ["/alerts?symbol=TCS", "/account", "/read?u=abc", "/research"]) {
  const r = await stranger.visit(p);
  assert.deepEqual([r.status, r.to], [307, `/auth/login?next=${encodeURIComponent(p)}`]);
}
for (const p of ["/watchlist", "/watchlist?x=1"]) { const r = await new Browser().visit(p); assert.deepEqual([r.status, r.to], [307, "/saved"], "someone new gets the list kept in their browser"); }
assert.equal((await stranger.visit("/watchlist")).to, "/auth/login?next=%2Fwatchlist", "someone who has begun with an account is asked to log in");
for (const p of ["/", "/dashboard", "/stock/TCS", "/news", "/saved"]) { const r = await stranger.visit(p); assert.equal(r.status, 200, `${p} is open to everyone`); assert(!r.headers.get("cache-control"), "and may be cached"); }

// --- two people ------------------------------------------------------------------------------
await fake.addAccount("bob@example.test", PASS);
assert.equal((await login(bob, "bob@example.test")).to, "/watchlist");
const LIST = "app/api/watchlist/route.ts", ONE = "app/api/watchlist/[id]/route.ts", ALERTS = "app/api/alerts/route.ts", ALERT = "app/api/alerts/[id]/route.ts";
const stock = (await alice.api(LIST, "POST", { body: { symbol: "tcs" } })).json.data, alert = (await alice.api(ALERTS, "POST", { body: { symbol: "TCS", triggers: { price: { condition: "above", target: 10 } } } })).json.data;
assert(stock.id && alert.id);
assert.deepEqual((await alice.api(LIST, "GET")).json.data, [{ symbol: "TCS", exchange: "NSE" }]);
assert.deepEqual((await bob.api(LIST, "GET")).json.data, []);
assert.deepEqual((await bob.api(ALERTS, "GET")).json.data, []);
assert.equal((await bob.api(ALERT, "PATCH", { id: alert.id, body: { status: "paused" } })).status, 404, "someone else's looks like it is not there");
await bob.api(ALERT, "DELETE", { id: alert.id });
await bob.api(ONE, "DELETE", { id: stock.id });
await bob.api(ALERTS, "POST", { body: { symbol: "INFY", user_id: alert.user_id, triggers: { news: { enabled: true } } } });
assert.equal((await alice.api(ALERTS, "GET")).json.data.length, 1, "nothing of Alice's changed or grew");
assert.equal((await alice.api(ALERTS, "GET")).json.data[0].status, "active");
assert.equal((await alice.api(LIST, "GET")).json.data.length, 1);
const bobs = JSON.stringify((await bob.api("app/api/account/export/route.ts", "GET")).json), alices = (await alice.api("app/api/account/export/route.ts", "GET")).json;
assert(!bobs.includes(alert.id) && !bobs.includes("alice") && bobs.includes("INFY"));
assert(alices.alerts.length === 1 && alices.watchlist_items.length === 1 && alices.incomplete.length === 0);
assert.equal((await alice.api(ALERT, "PATCH", { id: alert.id, body: { status: "paused" } })).json.data.status, "paused", "her own she can change");
for (const id of ["1", "' or 1=1 --", "../x"]) assert.equal((await alice.api(ALERT, "DELETE", { id })).status, 404);

// Notifications. What would reach a phone is caught here instead of being sent.
const PUSH = "app/api/push/route.ts", DEVICE = "app/api/push/[id]/route.ts", rung: string[] = [];
let service = 201;
https.request = ((url: URL, _o: unknown, answer: (r: unknown) => void) => ({ on() { return this; }, end() { rung.push(url.href); setImmediate(() => answer({ statusCode: service, destroy() {} })); } })) as unknown as typeof https.request;
const phoneAt = (name: string) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, expirationTime: null, keys: { p256dh: createECDH("prime256v1").generateKeys().toString("base64url"), auth: "a".repeat(22) } });
const shared = phoneAt("shared-phone"), ring = (b: Browser, body: unknown) => b.api(PUSH, "POST", { body, headers: { "sec-fetch-site": "same-origin", "user-agent": "Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0 Mobile Safari/537.36" } });
assert.equal((await ring(alice, shared)).status, 503, "nothing is kept before the keys are set");
assert.deepEqual((await alice.api(PUSH, "GET")).json.data, { key: null, devices: [] });
const vapid = generateVAPIDKeys();
Object.assign(process.env, { VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey });
for (const bad of [{}, { ...shared, endpoint: "https://evil.test/x" }, { ...shared, endpoint: "https://169.254.169.254/x" }, { ...shared, endpoint: "https://fcm.googleapis.com@evil.test/x" }, { ...shared, keys: { p256dh: "x", auth: "y" } }]) assert.equal((await ring(alice, bad)).status, 400);
assert.equal(rung.length, 0, "no address we do not know is ever called");
const hers = await ring(alice, { ...shared, user_id: "someone else", name: "<b>x</b>" });
assert.deepEqual([hers.status, hers.json.data.name, Object.keys(hers.json.data).sort()], [200, "Chrome on Android", ["created_at", "id", "name"]]);
assert.deepEqual(rung, [shared.endpoint], "one arrives at once, to show that it works");
const listed = (await alice.api(PUSH, "GET")).json.data;
assert.equal(listed.key, vapid.publicKey);
assert.deepEqual(listed.devices, [hers.json.data]);
assert(!JSON.stringify([listed, hers.json, (await alice.api("app/api/account/export/route.ts", "GET")).json]).match(/shared-phone|p256dh|endpoint/), "a device's address never comes back out");
assert.deepEqual((await alice.api("app/api/account/export/route.ts", "GET")).json.push_devices, [hers.json.data]);
assert.deepEqual((await bob.api(PUSH, "GET")).json.data.devices, []);
await bob.api(DEVICE, "DELETE", { id: hers.json.data.id });
await bob.api(PUSH, "DELETE");
assert.equal((await alice.api(PUSH, "GET")).json.data.devices.length, 1, "Bob cannot turn hers off");
assert.equal((await ring(bob, shared)).status, 200);
assert.deepEqual((await alice.api(PUSH, "GET")).json.data.devices, [], "a shared phone follows whoever turned it on last");
service = 410;
assert.equal((await ring(alice, phoneAt("dead"))).status, 502);
assert.deepEqual((await alice.api(PUSH, "GET")).json.data.devices, [], "one that is gone already is not kept");
service = 201;
await ring(alice, phoneAt("one")); await ring(alice, phoneAt("two"));
const [older] = (await alice.api(PUSH, "GET")).json.data.devices;
assert.equal((await alice.api(DEVICE, "DELETE", { id: older.id })).status, 200);
assert.equal((await alice.api(PUSH, "GET")).json.data.devices.length, 1);
for (const id of ["1", "../x"]) assert.equal((await alice.api(DEVICE, "DELETE", { id })).status, 404);
let asked = 0;
while (asked < 50 && (await ring(bob, shared)).status === 200) asked++;
assert(asked < 20, "nobody can make our server send without end");

// The research agent's tools act as the person asking.
const { buildAgentTools } = load("lib/agent/tools.ts");
const bobIs = await bob.run(async () => { const w = await load("lib/auth/who.ts").whoIs(await load("lib/supabase/server.ts").createClient()); return w.me; });
const tool = (name: string) => buildAgentTools({ me: { supabase: bobIs.supabase, user: { id: alices.account.id } } }).find((t: { name: string }) => t.name === name);
assert.equal((await tool("get_my_alerts").invoke({})).count, 0, "even told it is Alice, it reads only what Bob may");
assert((await tool("add_to_watchlist").invoke({ symbol: "WIPRO", exchange: "NSE" })).error);
// A field with a usual value may be left out. If its description says "required", Groq refuses the whole turn.
const { convertToOpenAITool } = require("@langchain/core/utils/function_calling");
for (const t of buildAgentTools({ me: { supabase: bobIs.supabase, user: { id: alices.account.id } } })) {
  const { properties = {}, required = [] } = convertToOpenAITool(t).function.parameters as { properties?: Record<string, object>; required?: string[] };
  for (const [field, about] of Object.entries(properties)) assert(!("default" in about && required.includes(field)), `${t.name}: ${field} has a usual value, so it may not be required`);
}

// --- other sites ------------------------------------------------------------------------------
for (const headers of [{ "sec-fetch-site": "cross-site" }, { origin: "https://evil.test" }, {}] as Record<string, string>[]) {
  assert.equal((await alice.api(LIST, "POST", { body: { symbol: "SBIN" }, headers })).status, 403);
  assert.equal((await alice.visit("/api/watchlist", headers, "POST")).status, 403);
}
for (const p of ["/api/razorpay/webhook", "/api/mcp", "/api/admin/refresh-ipos"]) assert.equal((await stranger.visit(p, {}, "POST")).status, 200, `${p} is called by other servers`);

// --- where a login leads -----------------------------------------------------------------------
for (const next of ["https://evil.test", "//evil.test", "/\\evil.test", "/.//evil.test", "javascript:alert(1)", "/api/account/export", "/auth/callback?code=1"]) {
  assert.equal((await login(new Browser(), "bob@example.test", PASS, next)).to, "/watchlist", next);
  fake.sessions.clear();
}
assert.equal((await login(new Browser(), "bob@example.test", PASS, "/alerts?symbol=TCS")).error, undefined);
const callback = async (b: Browser, query: string) => (await b.run(() => load("app/auth/callback/route.ts").GET(new NextRequest(`https://site.test/auth/callback${query}`, { headers: { cookie: [...b.jar].map(([k, v]) => `${k}=${v}`).join("; ") } })) as Promise<Response>)).headers.get("location");
const google = new Browser();
const away = (await google.form((_p, f) => auth.signInWithGoogle(f), { next: "/news" })).to!;
assert(away.startsWith(`${fake.url}/auth/v1/authorize`) && new URL(away).searchParams.get("redirect_to") === "https://site.test/auth/callback");
const back = new URL((await net(away, { redirect: "manual" })).headers.get("location")!);
assert.equal(await callback(stranger, back.search), "https://site.test/auth/login?notice=link", "a code from someone else's browser logs nobody in");
assert.equal(await callback(google, back.search), "https://site.test/news");
assert.equal(await callback(google, "?next=https://evil.test"), "https://site.test/auth/login?notice=google");
assert.equal(await callback(google, "?code=made-up&next=//evil.test"), "https://site.test/auth/login?notice=link");
Object.assign(process.env, { VERCEL_ENV: "production" });
assert.equal((await stranger.visit("//evil.test/x", { host: "old.vercel.app" })).headers.get("location")!.startsWith("https://site.test/"), true, "moving to our own domain leads nowhere else");
delete process.env.VERCEL_ENV;

// --- guessing ---------------------------------------------------------------------------------
const guesser = new Browser();
let tries = 0;
while (tries < 50 && (await login(guesser, "bob@example.test", `guess number ${tries}`)).error === wrong.error) tries++;
assert.equal(tries, 8);
assert.match((await login(guesser, "bob@example.test")).error!, /Too many tries/, "even with the right password");
assert.equal((await login(new Browser(), "bob@example.test")).to, "/watchlist", "Bob himself is not locked out");
let sent = 0;
while (sent < 50 && (await guesser.form(auth.forgotPassword, { email: "bob@example.test" })).to) sent++;
assert(sent <= 4, "nobody's inbox can be filled");
let made = 0;
while (made < 50 && (await guesser.form(auth.signUp, { ...NEW, email: `n${made}@example.test` })).to) made++;
assert(made <= 20);

// --- choosing a new password -------------------------------------------------------------------
const phone = new Browser(), laptop = new Browser(), thief = new Browser();
await login(phone, NEW.email);
assert.equal((await phone.form(auth.resetPassword, { password: "straight to the end" })).to, "/auth/forgot?old=1", "being logged in is not enough");
await laptop.form(auth.forgotPassword, { email: NEW.email });
const link = mail("recovery", NEW.email).token_hash;
assert.equal((await laptop.form(auth.openEmailLink, { token_hash: link, type: "recovery" })).to, "/auth/reset");
assert.equal((await thief.form(auth.openEmailLink, { token_hash: link, type: "recovery" })).to, "/auth/forgot?old=1", "a link works once");
assert.match((await laptop.form(auth.resetPassword, { password: "password12" })).error!, /easy to guess/);
const NEXT = "rain on a tin roof";
assert.equal((await laptop.form(auth.resetPassword, { password: NEXT })).to, "/auth/login?notice=changed");
for (const b of [phone, laptop]) assert.equal((await b.api(LIST, "GET")).status, 401, "every device is logged out");
assert.equal((await fake.db.query("select 1 from public.push_devices where user_id = $1", [alices.account.id])).rows.length, 0, "and none goes on getting notifications");
assert.equal((await phone.visit("/watchlist")).status, 307);
assert((await login(phone, NEW.email)).error, "the old password is dead");
assert.equal((await login(phone, NEW.email, NEXT)).to, "/watchlist");

// --- changes to the account --------------------------------------------------------------------
assert.match((await phone.form(account.changePassword, { password: "a brand new phrase", current: "guess guess guess" })).error!, /not your current/);
assert.match((await phone.form(account.changePassword, { password: "a brand new phrase" })).error!, /current password/);
await login(laptop, NEW.email, NEXT);
const oldCookie = new Map(phone.jar);
assert.equal((await ring(phone, phoneAt("before-the-change"))).status, 200);
assert.match(String((await phone.form(account.changePassword, { password: "a brand new phrase", current: NEXT })).done), /Notifications are off everywhere/);
assert.deepEqual((await phone.api(PUSH, "GET")).json.data.devices, [], "whoever was logged out gets no alerts either");
assert.equal((await phone.api(LIST, "GET")).status, 200, "this device stays in");
assert.equal((await laptop.api(LIST, "GET")).status, 401, "others do not");
thief.jar = oldCookie;
assert.equal((await thief.api(LIST, "GET")).status, 401, "nor does a copy of the old cookie");
assert((await phone.form(account.changeEmail, { email: "alice.new@example.test", current: "wrong wrong wrong" })).error);
const free = (await phone.form(account.changeEmail, { email: "alice.new@example.test", current: "a brand new phrase" })).done as string, taken = (await phone.form(account.changeEmail, { email: "bob@example.test", current: "a brand new phrase" })).done as string;
assert.equal(free.replace("alice.new@", "x@"), taken.replace("bob@", "x@"), "it does not say which emails have an account");
assert.equal((await phone.form(auth.openEmailLink, { token_hash: mail("email_change", NEW.email).token_hash, type: "email_change" })).to, "/auth/login?notice=half");
assert.equal((await phone.form(auth.openEmailLink, { token_hash: mail("email_change", "alice.new@example.test").token_hash, type: "email_change" })).to, "/account");
assert.equal((await phone.api("app/api/me/route.ts", "GET")).json.data.email, "alice.new@example.test");

// --- two-step login ----------------------------------------------------------------------------
const NOW = "alice.new@example.test", PW = "a brand new phrase";
assert((await phone.form(account.startTwoStep, { current: "wrong wrong wrong" })).error);
assert.equal((await phone.form(account.startTwoStep, { current: PW })).error, TOO_MANY, "asking for the password again is limited as well");
await load("lib/auth/limits.ts").forgetTries("prove", { ip: phone.ip, account: alices.account.id });
const setup = (await phone.form(account.startTwoStep, { current: PW })).setup as { id: string; key: string };
assert((await phone.form(account.finishTwoStep, { factor: setup.id, code: "000000" })).error);
assert.equal((await phone.form(account.finishTwoStep, { factor: setup.id, code: totp(setup.key) })).done, "Two-step login is on. Other devices are logged out.");
assert.equal((await phone.api(LIST, "GET")).status, 200);
const half = new Browser();
assert.equal((await login(half, NOW, PW, "/alerts")).to, "/auth/two-step?next=%2Falerts");
for (const f of personal) for (const m of methods(f)) assert.equal((await half.api(f, m, { id: someId, body: m === "GET" ? undefined : {} })).status, 401, `${m} ${f} with only the password`);
assert.equal((await half.api("app/api/me/route.ts", "GET")).json.data.email, null);
assert.equal((await half.visit("/watchlist")).to, "/auth/two-step?next=%2Fwatchlist");
assert.equal((await half.form(account.changePassword, { password: "sneaking past the code", current: PW })).to, "/auth/login?next=/account");
await half.form(auth.forgotPassword, { email: NOW });
assert.equal((await half.form(auth.openEmailLink, { token_hash: mail("recovery", NOW).token_hash, type: "recovery" })).to, "/auth/two-step?next=%2Fauth%2Freset", "a reset link does not skip it");
assert.equal((await half.form(auth.resetPassword, { password: "sneaking past the code" })).to, "/auth/two-step?next=/auth/reset");
const guesses: (string | undefined)[] = [];
for (let i = 0; i < 9; i++) guesses.push((await half.form(auth.enterCode, { code: "000000", next: "" })).error);
assert(guesses[0] && guesses[0] !== TOO_MANY && guesses.at(-1) === TOO_MANY, "codes cannot be guessed");
fake.sessions.clear();

// --- leaving ----------------------------------------------------------------------------------
await login(bob, "bob@example.test");
const copy = new Browser();
copy.jar = new Map(bob.jar);
await bob.run(() => auth.signOut());
assert.equal(bob.jar.size, 0, "nothing is left in the browser");
assert.equal((await copy.api(LIST, "GET")).status, 401, "and a copy of the cookie is worth nothing");
await login(bob, "bob@example.test"); copy.jar = new Map(); copy.ip = "198.51.100.77"; await login(copy, "bob@example.test");
await bob.run(() => auth.signOutEverywhere());
assert.equal((await copy.api(LIST, "GET")).status, 401, "log out everywhere means everywhere");

const DELETE = "app/api/account/delete/route.ts", bobId = [...fake.accounts.values()].find((a) => a.email === "bob@example.test")!.id;
copy.ip = "198.51.100.78"; await login(copy, "bob@example.test");
for (const body of [{}, { confirm: "delete", password: PASS }, { confirm: "DELETE" }, { confirm: "DELETE", password: "wrong wrong wrong" }]) assert([400, 403].includes((await copy.api(DELETE, "POST", { body })).status), JSON.stringify(body));
assert(fake.accounts.has(bobId));
assert.equal((await copy.api(DELETE, "POST", { body: { confirm: "DELETE", password: PASS } })).status, 200);
assert(!fake.accounts.has(bobId) && copy.jar.size === 0);
assert.equal((await fake.db.query("select 1 from public.alerts where user_id = $1", [bobId])).rows.length, 0);
assert.equal((await copy.api(LIST, "GET")).status, 401);

// --- people who logged in before this change stay logged in ------------------------------------
const old = new Browser();
await fake.addAccount("old@example.test", PASS);
await login(old, "old@example.test");
for (const [k, v] of [...old.jar]) { old.jar.delete(k); if (k.startsWith("__Host-bd-session")) old.jar.set(k.replace("__Host-bd-session", "sb-abcdefgh-auth-token"), v); }
assert.equal((await old.visit("/watchlist")).status, 200);
assert.equal((await old.api("app/api/me/route.ts", "GET")).json.data.email, "old@example.test");
assert([...old.jar.keys()].every((k) => k.startsWith("__Host-")), "and are moved to the safer cookie");
assert.equal((await old.api(LIST, "GET")).status, 200);

// --- the login pages and personal pages carry their own content policy ---------------------------
const one = await old.visit("/watchlist"), two = await old.visit("/watchlist"), csp = one.headers.get("content-security-policy")!;
assert(/'nonce-[^']{20,}'/.test(csp) && csp !== two.headers.get("content-security-policy"), "a new code each visit");
assert.equal(one.headers.get("cache-control"), "private, no-store");

console.error = quiet;
await fake.close();
console.log(`access checks ok (${doors} personal API calls tried without an account, with a made-up cookie and with only half a login)`);
process.exit(0);
