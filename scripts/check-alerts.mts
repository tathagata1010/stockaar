// The alert job through a long weekend: every run that vercel.json would start from Friday to Tuesday
// morning, on a clock of our own, with stand-ins for NSE, the model, prices, news and email. A filing
// made at 6 pm must raise one alert and only one. Nothing leaves this computer.
// Run: npx tsx scripts/check-alerts.mts
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { startFakeSupabase } from "./fake-supabase.mts";

(globalThis as { WebSocket?: unknown }).WebSocket ??= class {};
const fake = await startFakeSupabase();
for (const name of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "GROQ_API_KEY", "NVIDIA_API_KEY", "VERCEL", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"]) delete process.env[name];
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: fake.url, NEXT_PUBLIC_SUPABASE_ANON_KEY: fake.anonKey, SUPABASE_SERVICE_ROLE_KEY: fake.serviceKey, CRON_SECRET: "job", RESEND_API_KEY: "test" });

// --- a clock we turn, in India's time -----------------------------------------------------------
const RealDate = Date, MIN = 60_000, DAY = 86_400_000;
let clock = 0;
globalThis.Date = class extends RealDate { constructor(...a: unknown[]) { super(...((a.length ? a : [clock]) as [number])); } static now() { return clock; } } as DateConstructor;
/** "08 18:00" is 6 pm in India on 8 January 2027, a Friday. */
const at = (when: string) => RealDate.parse(`2027-01-${when.replace(" ", "T")}:00+05:30`);
const shown = (t: number) => new RealDate(t + 5.5 * 60 * MIN).toISOString().slice(8, 16).replace("T", " ");

// --- the runs, as Vercel reads them (UTC) --------------------------------------------------------
const { crons } = JSON.parse(fs.readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] };
const field = (f: string, n: number) => f.split(",").some((p) => { const [a, b = a] = p.split("-"); return p === "*" || (n >= Number(a) && n <= Number(b)); });
const due = crons.filter((c) => c.path === "/api/cron/check-alerts").map((c) => c.schedule.split(" "));
const runs: number[] = [];
for (let t = at("08 00:00"); t < at("12 09:00"); t += MIN) {
  const d = new RealDate(t), hits = due.filter(([m, h, dom, mon, dow]) => field(m, d.getUTCMinutes()) && field(h, d.getUTCHours()) && dom === "*" && mon === "*" && field(dow, d.getUTCDay())).length;
  assert(hits < 2, `two schedules start the same run at ${shown(t)}`);
  if (hits) runs.push(t);
}
const of = (day: string) => runs.map(shown).filter((t) => t.startsWith(day)).map((t) => t.slice(3));
const gap = (ts: string[]) => Math.max(...ts.slice(1).map((t, i) => (at(`08 ${t}`) - at(`08 ${ts[i]}`)) / MIN));
const friday = of("08"), sunday = of("10"), trading = friday.filter((t) => t >= "09:15" && t <= "15:30");
assert.deepEqual([friday[0], friday.at(-1), gap(friday)], ["08:38", "21:08", 30]);
assert.deepEqual([trading[0], trading.at(-1), gap(trading), trading.length], ["09:38", "15:23", 15, 24], "prices are looked at as often as ever");
assert.deepEqual([sunday[0], sunday.at(-1), gap(sunday)], ["08:38", "21:08", 30], "weekends too");

// What the page says about it.
const page = fs.readFileSync("app/(app)/alerts/page.tsx", "utf8");
assert(page.includes("Every 15 minutes on trading days, 9:38 am to 3:23 pm") && page.includes("At least every half hour, 8:38 am to 9:08 pm, weekends too"), "the Alerts page must say when the job really runs");
assert(!/ten minutes|all day|a stock every six hours|at most one from each alert/i.test(page));
assert(page.includes("At most one message on price or volume and one on news or filings, from each alert every six hours"));

// --- the world outside ---------------------------------------------------------------------------
type Row = { seq_id: string; symbol: string; desc: string; attchmntText: string; sort_date: string; sm_name: string };
const nse: Row[] = [], file = (when: string, symbol: string, text = `${symbol} board approved the results.`, desc = "Outcome of Board Meeting") => {
  nse.unshift({ seq_id: String(1000 + nse.length), symbol, desc, attchmntText: text, sm_name: symbol, sort_date: `2027-01-${when}:00` });
};
const mails: { to: string; subject: string; html: string; when: string }[] = [], asked: string[] = [], pausesRead: string[] = [], net = globalThis.fetch;
let nseUp = true, lookup = true, prices: Record<string, number> = {}, headlines: { symbol: string; title: string; when: string }[] = [], slow = 0, mailTakes = 0;
globalThis.fetch = (async (u: RequestInfo | URL, o?: RequestInit) => {
  const to = String(u instanceof Request ? u.url : u);
  if (to.startsWith("https://api.resend.com")) {
    const m = JSON.parse(String(o?.body));
    await new Promise((r) => setTimeout(r, mailTakes));
    mails.push({ to: m.to, subject: m.subject, html: m.html, when: shown(clock) });
    return Response.json({ id: "x" });
  }
  const person = to.match(/\/auth\/v1\/admin\/users\/(.+)$/)?.[1];
  if (person) return Response.json({ id: person, email: fake.accounts.get(person)!.email });
  if (to.includes("alert_notifications?") && to.includes("sent_at=gte")) pausesRead.push(shown(clock));
  if (to.startsWith(fake.url)) return !lookup && to.includes("alert_notifications?select=alert_id") ? Response.json({ message: "down" }, { status: 500 }) : net(u, o);
  if (/^https:\/\/www\.nseindia\.(com|in)\//.test(to)) {
    const q = new URL(to);
    if (q.pathname === "/") return new Response("", { headers: { "set-cookie": "nsit=1" } });
    assert.equal(q.pathname, "/api/corporate-announcements");
    if (!nseUp) return new Response("busy", { status: 503 });
    const day = (k: string) => q.searchParams.get(k)!.split("-").reverse().join("-");
    asked.push(`${day("from_date")} ${day("to_date")}`);
    return Response.json(nse.filter((r) => r.sort_date.slice(0, 10) >= day("from_date") && r.sort_date.slice(0, 10) <= day("to_date") && RealDate.parse(`${r.sort_date.replace(" ", "T")}+05:30`) <= clock));
  }
  throw new Error(`the test may not call ${to}`);
}) as typeof fetch;
const require = createRequire(import.meta.url), stand = (f: string, exports: object) => { const p = path.resolve(f); require.cache[p] = { id: p, filename: p, loaded: true, exports, children: [], paths: [] } as unknown as NodeJS.Module; };
stand("lib/upstox.ts", { getQuotes: async (l: { symbol: string; exchange: string }[]) => l.map((i) => ({ ...i, lastPrice: prices[i.symbol] ?? 100, changePct: 1.2, volume: 1 })), getQuote: async () => null });
stand("lib/news.ts", { getStockNews: async (symbol: string) => { clock += slow; return headlines.filter((h) => h.symbol === symbol && at(h.when) <= clock).map((h) => ({ title: h.title, url: `https://news.test/${encodeURIComponent(h.title)}`, publisher: "A paper", publishedAt: at(h.when) })); } });
// The model finds everything important except what calls itself routine, and writes no brief, so the fixed words are used.
stand("lib/ai/chat.ts", { runLLM: async (role: string, [, { content }]: { content: string }[]) => {
  if (role !== "fast") return null;
  const urls = [...content.matchAll(/\(url: (\S+)\)/g)].map((m) => m[1]);
  return JSON.stringify(urls.length ? { scores: urls.map((url) => ({ url, score: 8, reason: "x" })) } : { score: /routine/.test(content) ? 2 : /largest/.test(content) ? 9 : 8, summary: content.match(/use\): (.*)/)![1] });
} });
const noise: string[] = [], { error, warn } = console;
console.error = console.warn = (...a: unknown[]) => { noise.push(a.map(String).join(" ")); if (process.env.SHOW) error(...a); };

const { GET } = require(path.resolve("app/api/cron/check-alerts/route.ts"));
const job = async () => (await GET(new Request("https://site.test/api/cron/check-alerts", { headers: { authorization: "Bearer job" } }))).json();
const run = async (when: string) => { clock = at(when); return job(); };
/** Every scheduled run after `from` and up to `to`. */
const live = async (from: string, to: string) => { for (const t of runs) if (t > at(from) && t <= at(to)) { clock = t; await job(); } };
const person = async (name: string) => (await fake.addAccount(`${name}@example.test`, null)).id;
const alert = async (who: string, symbol: string, triggers: object, made = "07 10:00", exchange = "NSE") =>
  (await fake.db.query<{ id: string }>("insert into public.alerts (user_id, symbol, exchange, triggers, created_at) values ($1, $2, $3, $4, $5) returning id", [who, symbol, exchange, JSON.stringify(triggers), new RealDate(at(made)).toISOString()])).rows[0].id;
const FILING = { filing: { enabled: true } }, NEWS = { news: { enabled: true } }, above = (target: number) => ({ price: { condition: "above", target } });
const got = (name: string) => mails.filter((m) => m.to === `${name}@example.test`).map((m) => `${m.when} ${m.subject}`);
const log = async (id: string) => (await fake.db.query<{ kind: string; suppressed: boolean }>("select kind, suppressed from public.alert_notifications where alert_id = $1 order by sent_at", [id])).rows;

// --- Friday to Tuesday ---------------------------------------------------------------------------
const [ann, ben, cat, dev, eva, fay, hema] = await Promise.all(["ann", "ben", "cat", "dev", "eva", "fay", "hema"].map(person));
// Ann has two alerts on TCS, one of them at the other exchange: still one person.
const annFirst = await alert(ann, "TCS", FILING), annSecond = await alert(ann, "TCS", { ...FILING, ...above(1e6) }, "07 10:00", "BSE");
file("08 18:00", "TCS");
file("08 18:01", "TCS", "TCS has sent a routine certificate.");
// Ben hears of what is filed at night in the morning, on a Saturday.
await alert(ben, "INFY", FILING);
file("08 23:20", "INFY", "INFY won an order."); file("09 01:10", "INFY", "INFY signed its largest order.");
// Cat's price is reached on Friday afternoon, which holds back nothing she reads: the results come that evening.
// A second filing within six hours of them is kept for the end of that pause.
await alert(cat, "WIPRO", { ...FILING, ...above(200) });
file("08 17:30", "WIPRO"); file("08 18:40", "WIPRO", "WIPRO named a new chief.");
// Dev: Saturday's news and Sunday's filing. By Monday morning the news would have been too old to look at.
await alert(dev, "ITC", NEWS); await alert(dev, "SBIN", FILING);
headlines = [{ symbol: "ITC", title: "ITC to split a business", when: "09 11:00" }];
file("10 13:00", "SBIN");
// Eva asks at 7 pm about a company that filed at 6.
await alert(eva, "TCS", FILING, "08 19:00");
// Hema has what a new alert starts with: a price, news and filings. News comes on Sunday night, her price is reached on Monday at eleven.
const hemaAlert = await alert(hema, "TITAN", { ...NEWS, ...FILING, ...above(300) });
headlines.push({ symbol: "TITAN", title: "TITAN opens in Dubai", when: "10 22:00" }, { symbol: "TITAN", title: "More on TITAN in Dubai", when: "11 11:00" });
file("11 12:00", "TITAN", "TITAN board approved the results.");
// Fay's company files while NSE gives no answer all evening.
await alert(fay, "HAL", FILING);

await live("08 00:00", "08 14:30");
assert.deepEqual(mails, [], "nothing has happened yet");
prices.WIPRO = 250;
await live("08 14:30", "08 18:30");
assert.deepEqual(got("ann"), ["08 18:08 TCS — corporate filing"], "filed at 6 pm, told at 6:08");
assert.match(mails.find((m) => m.to.startsWith("ann"))!.html, /\+1\.20% today/);
assert.deepEqual(got("cat"), ["08 14:38 WIPRO — price hit ₹200", "08 17:38 WIPRO — corporate filing"], "a price does not hold back the results");
prices.WIPRO = 150;
await live("08 18:30", "08 19:10");
nseUp = false; file("08 19:20", "HAL");
await live("08 19:10", "08 23:59");
nseUp = true;
// On Saturday she follows a price that is past her level already, and stays there all weekend.
await alert(eva, "LT", above(50), "09 00:00");
assert.equal(got("cat").length, 2, "the second filing waits for the end of the pause, and nothing goes out at night");
await live("08 23:59", "11 10:55");
assert.deepEqual(got("hema"), ["11 08:38 TITAN — material news"], "the night's news, in the morning");
prices.TITAN = 320;
await live("11 10:55", "11 11:10");
assert.deepEqual(got("hema").slice(1), ["11 11:08 TITAN — price hit ₹300"], "the news at 8:38 does not hold back the price at eleven");
await live("11 11:10", "12 09:00");
assert.deepEqual(got("hema").slice(2), ["11 14:38 TITAN — corporate filing"], "a filing waits six hours after news, and a price that stays past its level is told once in six");
assert.deepEqual((await log(hemaAlert)).filter((n) => !n.suppressed).map((n) => n.kind), ["news", "price", "filing"], "the page shows what was sent, and not the second headline");
assert.equal((await log(hemaAlert)).filter((n) => n.kind === "news" && n.suppressed).length, 1, "which was let go");
assert.deepEqual(got("ann"), ["08 18:08 TCS — corporate filing"], "and never again, whatever else she has on TCS");
assert.deepEqual([await log(annFirst), await log(annSecond)], [[{ kind: "filing", suppressed: false }], [{ kind: "filing", suppressed: true }]], "the page shows it once");
assert.deepEqual(got("ben"), ["09 08:38 INFY — 2 corporate filings"], "two filed in the night are one message in the morning");
const night = mails.find((m) => m.to.startsWith("ben"))!.html;
assert(night.indexOf("largest order") < night.indexOf("won an order") && night.includes("INFY won an order."), "both are in it, the one that matters most first");
assert(/on the last trading day\)/.test(night) && />Last trading day</.test(night) && !/% today/.test(night), "no Friday price is called today's on a Saturday");
assert.deepEqual(got("cat").slice(2), ["09 08:38 WIPRO — corporate filing"], "kept, not lost");
assert.deepEqual(got("dev"), ["09 11:08 ITC — material news", "10 13:08 SBIN — corporate filing"], "the weekend is covered");
assert.deepEqual(got("fay"), ["09 08:38 HAL — corporate filing"], "a silent evening at NSE is made up for");
assert.deepEqual(got("eva"), ["11 09:38 LT — price hit ₹50"], "no old filing, and a price only when the market opens on Monday");
for (const m of mails) { const t = m.when.slice(3); assert(t >= "08:30" && t < "21:30", `${m.to} was written to at ${m.when}`); }
assert(asked.length > 100 && asked.every((a) => { const [from, to] = a.split(" "); return (RealDate.parse(to) - RealDate.parse(from)) / DAY === 1; }), "one request to NSE a run, for yesterday and today");

assert(pausesRead.length > 0 && new Set(pausesRead).size === pausesRead.length, "one question a run about the pauses");
assert(!pausesRead.some((t) => t < "08 14:53"), "and none while nobody has been told anything");

// Hema's price is still past its level the next day: told again, once. When the log cannot say what is in its pause, she is left for the next run.
await run("12 09:38"); await run("12 09:53");
lookup = false; await run("12 10:08"); lookup = true;
await run("12 10:23");
assert.deepEqual(got("hema").slice(3), ["12 09:38 TITAN — price hit ₹300"]);
// Sent, but the log could not be marked with what: then everything about it is quiet, as it was before the two were kept apart.
await fake.db.query("update public.alert_notifications set suppressed = true where alert_id = $1", [hemaAlert]);
await run("12 10:38");
assert.equal(got("hema").length, 4, "nobody is told twice for that");

// A run started by hand at night does nothing, even with something to tell.
file("12 21:40", "SBIN", "SBIN raised money.");
const before = mails.length, requests = asked.length;
for (const t of ["12 21:45", "13 02:00", "13 08:10"]) assert.deepEqual(await run(t), { ok: true, night: true, checked: 0, triggered: 0 });
assert.deepEqual([mails.length, asked.length], [before, requests]);

// The same run delivered twice at the same moment, which Vercel says can happen: both of Ann's alerts, one email.
file("13 10:00", "TCS", "TCS bought a company.");
clock = at("13 10:08"); mailTakes = 400;
await Promise.all([job(), job(), job()]);
mailTakes = 0;
await run("13 10:23");
assert.equal(got("ann").length, 2);

// While the log of what was told cannot be read, nothing is sent from it. Once it can, one is.
file("13 17:00", "SBIN", "SBIN named a chairman.");
lookup = false;
const dev1 = got("dev").length;
await run("13 17:08"); await run("13 17:38");
assert.equal(got("dev").length, dev1);
lookup = true;
await run("13 18:08"); await run("13 18:38");
assert.equal(got("dev").length, dev1 + 1);

// Slow news: 20 seconds a company. The run stops by itself well inside its 60, and the rest comes with the next ones.
await fake.db.query("delete from public.alerts");
const gil = await person("gil"), many = ["ACC", "DLF", "GAIL", "IOC", "MRF", "NTPC", "ONGC", "PNB", "SAIL", "UPL"];
for (const s of many) await alert(gil, s, NEWS, "14 09:00");
headlines = many.map((symbol) => ({ symbol, title: `${symbol} in the news`, when: "14 10:00" }));
slow = 20_000;
const first = await run("14 10:08"), took = (clock - at("14 10:08")) / 1000;
assert(first.waiting > 0 && took < 160, `stopped after ${took} s of pretended waiting`);
slow = 0;
await run("14 10:23");
assert.equal(new Set(got("gil").map((m) => m.slice(9))).size, many.length, "nobody is forgotten");
assert.equal(got("gil").length, many.length, "and nobody hears twice");

globalThis.Date = RealDate; globalThis.fetch = net; Object.assign(console, { error, warn });
assert(!noise.some((l) => /example\.test/.test(l)), "no address is written to the log");
await fake.close();
console.log("alert checks ok");
process.exit(0);
