// Checks what people can send us and vote on: only our own ideas take votes, messages are tidied,
// nothing they type can act as code in our inbox, and nobody can flood it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DONE, IDEAS, isIdea, ranked, readTold, sortOf } from "../lib/ideas";

let done = 0;
const check = async (name: string, work: () => void | Promise<void>) => { try { await work(); done++; } catch (e) { console.error(`FAILED ${name}`); throw e; } };

await check("each idea has its own short id, and none promises a tip", () => {
  assert.equal(new Set(IDEAS.map((i) => i.id)).size, IDEAS.length);
  for (const i of IDEAS) { assert.match(i.id, /^[a-z-]{3,40}$/); assert.ok(!/\b(buy|sell|target price|multibagger|best stock)\b/i.test(`${i.title} ${i.text}`), i.id); }
  assert.ok(isIdea("hindi") && !isIdea("made-up") && !isIdea(7) && !isIdea("__proto__"));
  for (const d of DONE) assert.ok(d.asked && d.did && d.when);
});
await check("every page somebody reads asks whether it helped", () => {
  // Personal pages, forms, lists of links and legal pages do not ask.
  const quiet = /^(account|alerts|watchlist|research|read|about|connect|contact|disclaimer|ideas|learn|pricing|privacy|refund-policy|terms)$/;
  const missing = ["app/(app)", "app/(marketing)"].flatMap((d) => (readdirSync(d, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, "/")).filter((f) => /(^|\/)page\.tsx$/.test(f))
    .filter((f) => !(quiet.test(f.replace(/\/?page\.tsx$/, "")) || f.startsWith("read/")) && !/<(PageFooter|SendRow|CalcPage)\b/.test(readFileSync(`${d}/${f}`, "utf8"))));
  assert.deepEqual(missing, []);
  assert.match(readFileSync("components/PageFooter.tsx", "utf8"), /<SendRow\b/); assert.match(readFileSync("components/calculators/CalcPage.tsx", "utf8"), /<SendRow\b/);
});
await check("the most wanted comes first, and a tie keeps its place", () => {
  assert.deepEqual(ranked(IDEAS, {}), IDEAS);
  const last = IDEAS.at(-1)!;
  assert.equal(ranked(IDEAS, { [last.id]: 3 })[0], last); assert.equal(ranked(IDEAS, { [last.id]: 3 })[1], IDEAS[0]);
});
await check("a message is tidied, and a bad one says why", () => {
  assert.deepEqual(readTold({ words: "  no SIP on /funds  ", page: "/funds?x=1#y", email: " Me@Example.test " }), { words: "no SIP on /funds", page: "/funds", email: "me@example.test" });
  assert.deepEqual(readTold({ words: "हिंदी में चाहिए", page: "https://evil.test", email: "" }), { words: "हिंदी में चाहिए", page: "/", email: null });
  for (const bad of [null, 3, {}, { words: "a" }, { words: "x".repeat(2001) }, { words: ["a", "b", "c"] }, { words: "fine words", email: "nope" }, { words: "fine words", email: 'a@b.c"><x' }]) assert.ok("error" in readTold(bad), JSON.stringify(bad)?.slice(0, 40));
});
await check("what is counted is the sort of page, never the company", () => {
  assert.equal(sortOf("/stock/TCS"), "stock"); assert.equal(sortOf("/"), "home"); assert.equal(sortOf("/A B"), "home");
});

// The two doors themselves, with the mail service and the database stood in for.
for (const k of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];
process.env.RESEND_API_KEY = "test"; process.env.EMAIL_FROM = "Test <a@example.test>";
type Mail = { to: string; subject: string; html: string; text: string; reply_to?: string };
const mails: Mail[] = []; let working = true;
globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
  assert.equal(String(url), "https://api.resend.com/emails", "nothing else is called");
  if (!working) return new Response("no", { status: 500 });
  mails.push(JSON.parse(String(init!.body)) as Mail);
  return Response.json({ id: "1" });
}) as typeof fetch;
const quiet = console.error; console.error = () => {};
const feedback = (await import("../app/api/feedback/route")).POST, ideas = (await import("../app/api/ideas/route")).POST;
const { CONTACT_EMAIL } = await import("../lib/constants");
const post = (go: typeof feedback, body: unknown, ip: string) => go(new Request("https://site.test/api/x", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }));

await check("a message reaches our inbox as words, and a reply goes back to whoever wrote", async () => {
  const r = await post(feedback, { words: "<img src=x onerror=alert(1)> & more", page: "/stock/TCS", email: "me@example.test" }, "1.1.1.1");
  assert.equal(r.status, 200); assert.equal(mails.length, 1);
  const [m] = mails;
  assert.equal(m.to, CONTACT_EMAIL); assert.equal(m.reply_to, "me@example.test"); assert.ok(!m.html.includes("<img") && m.html.includes("&#60;img")); assert.ok(!m.subject.includes("img"));
});
await check("a box only programs fill in sends nothing, and says nothing", async () => {
  assert.equal((await post(feedback, { words: "cheap loans", site: "http://spam.test" }, "1.1.1.2")).status, 200); assert.equal(mails.length, 1);
});
await check("rubbish is refused, and one network can send only so many", async () => {
  assert.equal((await post(feedback, "{", "1.1.1.3")).status, 400);
  const got: number[] = []; for (let i = 0; i < 22; i++) got.push((await post(feedback, { words: `message ${i}` }, "1.1.1.4")).status);
  assert.deepEqual([got[0], got[19], got[20]], [200, 200, 429]);
});
await check("the inbox is never flooded, whoever sends", async () => {
  for (let i = 0; i < 90; i++) await post(feedback, { words: `message ${i}` }, `2.2.2.${i}`);
  assert.equal(mails.length, 60);
});
await check("when nothing could take a message, it is not called sent", async () => {
  working = false;
  const r = await post(feedback, { words: "hello there" }, "3.3.3.3");
  assert.equal(r.status, 503); assert.ok(((await r.json()) as { error: string }).error.includes(CONTACT_EMAIL));
});
await check("only our ideas take votes, from a proper device number, and an unsaved vote says so", async () => {
  const device = "44444444-4444-4444-8444-444444444444";
  for (const bad of [null, { idea: "made-up", device, on: true }, { idea: "hindi", device: "me", on: true }, { idea: "hindi", device, on: "yes" }]) assert.equal((await post(ideas, bad, "4.4.4.4")).status, 400);
  assert.equal((await post(ideas, { idea: "hindi", device, on: true }, "4.4.4.4")).status, 503);
});
console.error = quiet;
console.log(`Ideas and messages: ${done} checks passed`);
