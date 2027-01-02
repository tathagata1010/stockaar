// Small checks on the pieces that keep accounts safe, and on the code itself, so a new route or
// page cannot quietly skip them. Run: npx tsx scripts/check-security.mts
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:9"; // Nobody answers: limits have to hold without Redis.
process.env.UPSTASH_REDIS_REST_TOKEN = "test";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
process.env.RAZORPAY_WEBHOOK_SECRET = "whsec";

const { safeNext } = await import("../lib/safe-next");
const { fromThisSite } = await import("../lib/auth/same-site");
const { MIN_PASSWORD, passwordProblem, passwordLeaked } = await import("../lib/auth/password");
const { allowed, forgetTries, network, LIMITS } = await import("../lib/auth/limits");
const { isJob, sameSecret } = await import("../lib/auth/job-key");
const { isPublicAddress, publicUrl, publicFetch } = await import("../lib/net/public-fetch");
const { isCacheable } = await import("../lib/ai/response-cache");
const { isPersonalTool } = await import("../lib/agent/tools");
const { verifyWebhookSignature } = await import("../lib/razorpay");
const { signedInRecently, cameByEmailLink } = await import("../lib/auth/who");
const { default: csp } = await import("../lib/csp.js") as unknown as { default: { contentPolicy: (v?: object) => string } };

// --- where a login may lead ---
for (const good of ["/watchlist", "/stock/TCS?tab=chart#news", "/auth/reset", "/account#security"]) assert.equal(safeNext(good), good);
for (const bad of [
  "https://evil.test", "//evil.test", "/\\evil.test", "\\\\evil.test", "/\t/evil.test", "/\n//evil.test", "/.//evil.test", "/x/..//evil.test", "javascript:alert(1)", "data:text/html,x",
  " /watchlist", "evil.test", "", "/api/account/export", "/auth/login", "/auth/callback?code=x", "/auth", `/${"a".repeat(600)}`, null, undefined, 5, ["/x"], { toString: () => "/x" },
]) assert.equal(safeNext(bad), "/watchlist", `refused: ${JSON.stringify(bad)}`);

// --- changes asked for by other sites ---
const ask = (method: string, headers: Record<string, string> = {}) => fromThisSite({ method, headers: new Headers(headers) });
assert(ask("GET") && ask("GET", { "sec-fetch-site": "cross-site" }), "reading a page from a link is fine");
assert(ask("POST", { "sec-fetch-site": "same-origin" }) && ask("POST", { origin: "https://site.test", host: "site.test" }));
for (const h of [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { "sec-fetch-site": "none" }, { origin: "https://evil.test", host: "site.test" }, { origin: "null", host: "site.test" }, { host: "site.test" }, {}] as Record<string, string>[]) {
  for (const m of ["POST", "PATCH", "PUT", "DELETE"]) assert(!ask(m, h), `${m} refused: ${JSON.stringify(h)}`);
}

// --- passwords ---
assert(MIN_PASSWORD >= 8);
for (const bad of ["short", "123456789", "password12", "Bazaardots1", "nifty12345", "ravi.kumar12"]) assert(passwordProblem(bad, "ravi.kumar@example.test"), `too easy: ${bad}`);
for (const good of ["correct horse battery", "मेरा पासवर्ड", "a".repeat(64), "no digits or symbols here"]) assert.equal(passwordProblem(good, "ravi@example.test"), null, good);
assert(passwordProblem("अ".repeat(30)), "72 bytes is the most that would be read");
const realFetch = globalThis.fetch;
let asked = "";
// "hunter2hunter2" and its place in the list, as haveibeenpwned.com would send it.
globalThis.fetch = (async (u: string) => { asked = u; return new Response("0018A45C4D1DEF81644B54AB7F969B88D65:0\r\n" + (await import("node:crypto")).createHash("sha1").update("hunter2hunter2").digest("hex").toUpperCase().slice(5) + ":42"); }) as typeof fetch;
assert.equal(await passwordLeaked("hunter2hunter2"), true);
assert.match(asked, /\/range\/[0-9A-F]{5}$/, "only five characters of the fingerprint leave");
assert.equal(await passwordLeaked("something nobody has used"), false);
globalThis.fetch = (async () => { throw new Error("down"); }) as typeof fetch;
assert.equal(await passwordLeaked("something nobody has used"), false, "their being down keeps nobody out");
assert.equal(await passwordLeaked("Qwertyuiop"), true, "the commonest are still refused");
globalThis.fetch = realFetch;

// --- limits, with Redis away ---
const me = { ip: "1.2.3.4", account: "a@example.test" }, both = LIMITS.login.find((r) => r.per === "both")!.max;
for (let i = 0; i < both; i++) assert(await allowed("login", me), `try ${i + 1}`);
assert(!(await allowed("login", me)), "then it stops");
assert(!(await allowed("login", { ...me, account: " A@Example.test " })), "however the address is typed");
assert(await allowed("login", { ip: "5.6.7.8", account: me.account }), "the owner can still get in from elsewhere");
assert(await allowed("login", { ...me, account: "b@example.test" }), "and others from the same network");
await forgetTries("login", me);
assert(await allowed("login", me), "a reset password starts the count again");
const crowd = LIMITS.signup.find((r) => r.per === "network")!.max;
for (let i = 0; i < crowd; i++) await allowed("signup", { ip: "9.9.9.9", account: `n${i}@example.test` });
assert(!(await allowed("signup", { ip: "9.9.9.9", account: "last@example.test" })), "one network cannot make accounts all day");
assert.equal(network("2001:db8:1:2:aaaa::1"), network("2001:0db8:1:2:bbbb::9"), "one home counts as one");
assert.notEqual(network("2001:db8:1:2::1"), network("2001:db8:1:3::1"));
assert.equal(network("::ffff:1.2.3.4"), "1.2.3.4");

// --- secrets ---
const job = (auth?: string) => isJob({ headers: new Headers(auth ? { authorization: auth } : {}) });
process.env.CRON_SECRET = "s3cret";
assert(job("Bearer s3cret"));
for (const bad of [undefined, "Bearer s3cre", "Bearer s3cret ", "s3cret", "Bearer ", "bearer s3cret"]) assert.equal(job(bad), bad === "Bearer s3cret ", `job key: ${bad}`);
delete process.env.CRON_SECRET;
Object.assign(process.env, { NODE_ENV: "production" });
assert(!job() && !job("Bearer undefined") && !job("Bearer "), "no secret set: nobody gets in on the live site");
assert(sameSecret("a", "a") && !sameSecret("a", "ab"));
const event = '{"event":"subscription.charged"}', signature = createHmac("sha256", "whsec").update(event).digest("hex");
assert(verifyWebhookSignature(event, signature));
for (const bad of ["", "x", signature.slice(1), signature.replace(/.$/, "z")]) assert(!verifyWebhookSignature(event, bad));
assert(!verifyWebhookSignature(event + " ", signature));

// --- proof of who is at the keyboard ---
const ago = (method: string, minutes: number) => ({ amr: [{ method, timestamp: Date.now() / 1000 - minutes * 60 }] });
assert(signedInRecently(ago("oauth", 5)) && !signedInRecently(ago("oauth", 11)) && !signedInRecently(ago("totp", 1)) && !signedInRecently({}));
assert(cameByEmailLink(ago("recovery", 5)) && cameByEmailLink(ago("otp", 5)) && !cameByEmailLink(ago("password", 1)) && !cameByEmailLink(ago("otp", 16)));

// --- addresses our server may open for someone ---
for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "2001:db8::1", "nonsense"]) assert(!isPublicAddress(ip), ip);
for (const ip of ["1.1.1.1", "8.8.8.8", "172.32.0.1", "2606:4700:4700::1111"]) assert(isPublicAddress(ip), ip);
for (const u of ["http://localhost/", "http://127.1/", "http://2130706433/", "http://0x7f000001/", "http://[::1]/", "file:///etc/passwd", "ftp://example.com/", "http://a:b@example.com/", "http://example.com:6379/", "http://db.internal/", "http://box/"]) assert.equal(publicUrl(u), null, u);
await assert.rejects(publicFetch("http://169.254.169.254/latest/meta-data/", { timeoutMs: 1000, maxBytes: 10 }), { name: "Refused" });

// --- what the research agent may keep and show to others ---
const turn = { message: "Is TCS cheap?" };
assert(isCacheable(turn) && !isCacheable({ ...turn, history: 1 }) && !isCacheable({ ...turn, articleBody: "x".repeat(60) }) && !isCacheable({ message: "how is my portfolio" }));
for (const t of ["get_my_watchlist", "get_my_alerts", "get_my_portfolio_holdings", "add_to_watchlist", "propose_alert", "run_portfolio_doctor", "anything_new"]) assert(isPersonalTool(t), t);
for (const t of ["get_quote", "get_news", "get_scorecard"]) assert(!isPersonalTool(t), t);

// --- content policy ---
const open = csp.contentPolicy(), strict = csp.contentPolicy({ nonce: "abc", hashes: ["sha256-x"] });
for (const p of [open, strict]) for (const rule of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "connect-src 'self'", "https://project.supabase.co https://accounts.google.com"]) assert(p.includes(rule), rule);
const scripts = (p: string) => p.split("; ").find((r) => r.startsWith("script-src"))!;
assert.equal(scripts(strict), "script-src 'self' 'nonce-abc' 'strict-dynamic' 'sha256-x'");
assert(!open.includes("unsafe-eval") && !scripts(open).includes("https:;") && !/script-src[^;]* https: /.test(open));

// --- the code itself ---
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.(ts|tsx|js)$/.test(e.name) ? [path.join(dir, e.name).replace(/\\/g, "/")] : []));
const all = [...files("app"), ...files("components"), ...files("lib"), "proxy.ts"], src = (f: string) => fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n");
const only = (what: RegExp, where: string[], why: string) => assert.deepEqual(all.filter((f) => what.test(src(f))).sort(), [...where].sort(), why);

only(/SERVICE_ROLE_KEY/, [
  "lib/supabase/service.ts",
  "app/api/cron/check-alerts/route.ts", "app/api/cron/daily-brief/route.ts", // jobs
  "app/api/razorpay/webhook/route.ts",
  "app/api/account/delete/route.ts", // Supabase lets nobody else remove an account; only ever the caller's own
  "app/api/newsletter/subscribe/route.ts", "app/api/newsletter/unsubscribe/route.ts", // people without an account; the table is closed to all but this key
  "app/api/guidance/nudge/route.ts", "lib/guidance/index.ts", // company data, nothing personal
], "the key that skips every row rule is used in these files only. Think twice before adding one");
only(/getServiceClient/, [
  "lib/supabase/service.ts",
  "lib/news.ts", "lib/news/crawler.ts", "lib/news/stored.ts", // shared news
  "lib/ideas-store.ts", // messages and votes from people without an account; both tables are closed to all but this key
], "shared news, and what people send us");
only(/from "web-push"/, ["lib/push/send.ts"], "notifications go out through one file, which checks where each address leads");
only(/p256dh/, ["lib/push/send.ts", "app/api/push/route.ts"], "nothing else handles what is needed to reach somebody's phone");
only(/ideas-store/, ["app/(marketing)/ideas/page.tsx", "app/api/feedback/route.ts", "app/api/ideas/route.ts"], "messages are only ever written, and only our server counts votes");
only(/devLogin/, ["lib/auth/dev.ts", "lib/auth/user.ts", "lib/supabase/middleware.ts", "app/api/ai/brief/route.ts", "app/api/agent/chat/route.ts"], "the login shortcut for a developer's own computer");
assert.match(src("lib/auth/dev.ts"), /process\.env\.NODE_ENV !== "production" && !process\.env\.VERCEL;/);
for (const f of files("app").filter((f) => f.startsWith("app/api/"))) assert(!/NODE_ENV|DEV BYPASS/.test(src(f)), `${f}: no login shortcuts of its own`);
only(/@supabase\/ssr/, ["lib/supabase/server.ts", "lib/supabase/middleware.ts", "lib/supabase/cookies.ts"], "the session is only read on the server");
for (const f of all.filter((f) => /^["']use client["']/.test(src(f)))) assert(!/lib\/supabase|@supabase|SUPABASE_/.test(src(f)), `${f}: the browser never talks to Supabase`);

const routes = files("app/api").filter((f) => f.endsWith("/route.ts"));
const PERSONAL = ["account", "alerts", "push", "watchlist", "agent", "ai"];
for (const f of routes) {
  const text = src(f), handlers = [...text.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\((\w+)?[\s\S]*?\n\}/g)];
  if (/\/api\/(cron|admin)\//.test(f)) for (const h of handlers) assert.match(h[0], /isJob\(/, `${f} ${h[1]} checks the job key`);
  if (PERSONAL.includes(f.split("/")[2])) { assert(handlers.length, f); for (const h of handlers) assert.match(h[0], /await requireUser\(\w+\)/, `${f} ${h[1]} asks who it is`); }
  assert(!/auth\.getUser\(|auth\.getSession\(/.test(text), `${f}: use requireUser, which also checks two-step login and where the request came from`);
}
const { PERSONAL: gated } = await import("../lib/supabase/middleware");
for (const p of gated) for (const f of files(`app/(app)${p}`).filter((f) => f.endsWith("/page.tsx"))) assert.match(src(f), /await pageUser\(/, `${f} checks for itself, not only in the proxy`);
const config = src("next.config.js"), left = config.match(/\(\?!\(\?:([a-z|]+)\)/)![1].split("|");
for (const p of gated) assert(left.includes(p.slice(1)), `${p}: two content policies on one page would clash`);

for (const f of all) if (/dangerouslySetInnerHTML/.test(src(f))) assert(["app/layout.tsx", "app/(app)/stock/[symbol]/page.tsx", "app/(app)/ipos/[slug]/page.tsx", "app/(marketing)/learn/[slug]/page.tsx", "components/reader/ReaderView.tsx", "components/calculators/CalcPage.tsx"].includes(f), `${f}: raw HTML needs a reason and cleaning`);
// These three put names from outside into the page, for search engines only, and always through the cleaner.
for (const f of ["app/(app)/stock/[symbol]/page.tsx", "app/(app)/ipos/[slug]/page.tsx", "components/calculators/CalcPage.tsx"]) for (const [use] of src(f).matchAll(/__html:[^}]*/g)) assert.match(use, /^__html: jsonLdText\(\w+\)/, `${f}: ${use}`);
console.log("security checks ok");
