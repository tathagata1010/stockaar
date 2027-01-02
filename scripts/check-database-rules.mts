// The database's own rules, on real Postgres with every migration applied: what a visitor, one
// person, another person and our server can each do to each table. The website could have a bug,
// and anyone can call the database directly with the public key, so these have to hold alone.
// Run: npx tsx scripts/check-database-rules.mts
import assert from "node:assert/strict";
import { PLANS } from "../lib/constants";
import { MAX_DEVICES } from "../lib/push/address";
import { as, openDatabase, type Claims } from "./fake-supabase.mts";

const db = await openDatabase();
const [A, B] = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
await db.query("insert into auth.users (id, email) values ($1, 'a@example.test'), ($2, 'b@example.test')", [A, B]);
const person = (sub: string, aal = "aal1"): Claims => ({ sub, role: "authenticated", aal });
const a = (sql: string, args?: unknown[]) => as(db, "authenticated", person(A), sql, args), b = (sql: string, args?: unknown[]) => as(db, "authenticated", person(B), sql, args);
const visitor = (sql: string, args?: unknown[]) => as(db, "anon", null, sql, args), server = (sql: string, args?: unknown[]) => as(db, "service_role", null, sql, args);
const denied = (p: Promise<unknown>, why: string) => assert.rejects(p, (e: { code?: string }) => e.code === "42501", why);

// Every table is behind the rules, including any added later.
const open = await db.query<{ relname: string }>("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
assert.deepEqual(open.rows, [], "every public table has row level security on");
const views = await db.query<{ relname: string }>("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm')");
assert.deepEqual(views.rows, [], "a view skips the rules of the tables under it unless made with security_invoker: check it by hand, then list it here");
const loose = await db.query<{ proname: string }>("select proname from pg_proc p where pronamespace = 'public'::regnamespace and prosecdef and (proconfig is null or not exists (select 1 from unnest(proconfig) c where c like 'search_path=%'))");
assert.deepEqual(loose.rows, [], "functions that run with the owner's rights fix their search path");

// --- one row of everything for A, made the way the app makes it ---
assert.equal((await a("select plan from public.profiles")).rows.length, 1, "a new account gets its profile");
const [watch] = (await a("insert into public.watchlist_items (user_id, symbol) values ($1, 'TCS') returning id", [A])).rows;
const [alert] = (await a("insert into public.alerts (user_id, symbol, triggers) values ($1, 'TCS', '{\"news\":{\"enabled\":true}}') returning id", [A])).rows;
const [imported] = (await a("insert into public.portfolio_imports (user_id, source, holdings) values ($1, 'csv', '[]') returning id", [A])).rows;
await a("insert into public.portfolio_diagnostics (import_id, health_score, doctors_note, model) values ($1, 50, 'note', 'm')", [imported.id]);
const [thread] = (await a("insert into public.agent_threads (user_id) values ($1) returning id", [A])).rows;
await server("insert into public.agent_messages (thread_id, role, content) values ($1, 'user', 'hi')", [thread.id]);
await server("insert into public.agent_actions (thread_id, kind, args, status) values ($1, 'watchlist_add', '{}', 'confirmed')", [thread.id]);
await server("insert into public.alert_notifications (alert_id, kind, payload) values ($1, 'news', '{}')", [alert.id]);
await server("insert into public.alert_history (alert_id, price_at_trigger) values ($1, 10)", [alert.id]);
await server("insert into public.newsletter_subscribers (email) values ('a@example.test')");
const [P256, AUTH] = ["B".repeat(87), "a".repeat(22)], at = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;
const turnOn = (who: typeof a, id: string, endpoint: string) => who("insert into public.push_devices (user_id, name, endpoint, p256dh, auth) values ($1, 'Chrome on Android', $2, $3, $4) returning id", [id, endpoint, P256, AUTH]);
const [device] = (await turnOn(a, A, at("phone-of-a"))).rows;

// --- reading ---
/** Nobody reads a device's address back, so that table is asked for the rest. */
const cols = (t: string) => (t === "push_devices" ? "id, user_id, created_at, name" : "*");
const OWN = ["push_devices", "profiles", "watchlist_items", "alerts", "alert_history", "alert_notifications", "portfolio_imports", "portfolio_diagnostics", "agent_threads", "agent_messages", "agent_actions"];
for (const t of OWN) {
  assert.equal((await a(`select ${cols(t)} from public.${t}`)).rows.length, 1, `${t}: A sees their own`);
  const theirs = (await b(`select ${cols(t)} from public.${t}`)).rows;
  assert.equal(theirs.length, t === "profiles" ? 1 : 0, `${t}: B sees nothing of A's`);
  if (t === "profiles") assert.equal(theirs[0].user_id, B);
  await denied(visitor(`select ${cols(t)} from public.${t}`), `${t}: closed to visitors`);
}
for (const c of ["*", "endpoint", "p256dh", "auth"]) await denied(a(`select ${c} from public.push_devices`), `a device's ${c} is read by our server only`);
await denied(a("select id from public.push_devices where endpoint like 'https://%'"), "nor guessed at letter by letter");
assert.equal((await server("select endpoint from public.push_devices")).rows.length, 1, "which can, to send to it");
await denied(a("select * from public.newsletter_subscribers"), "the mailing list is closed to everyone but our server");
await denied(visitor("select * from public.newsletter_subscribers"), "the mailing list is closed to visitors");

// What people tell us can hold an email address, and votes a device's number: nobody but our server.
await server("insert into public.feedback (page, words, email) values ('/funds', 'where is my fund?', 'a@example.test')");
const DEVICE = "44444444-4444-4444-8444-444444444444";
for (let i = 0; i < 2; i++) await server("insert into public.idea_votes (idea, device) values ('hindi', $1) on conflict do nothing", [DEVICE]);
assert.deepEqual((await server("select idea, votes::int from public.idea_counts()")).rows, [{ idea: "hindi", votes: 1 }], "one device is one vote");
for (const who of [a, visitor]) {
  for (const t of ["feedback", "idea_votes"]) await denied(who(`select * from public.${t}`), `${t} is closed`);
  await denied(who("insert into public.feedback (page, words) values ('/', 'spam')"), "messages come through our server, which counts them");
  await denied(who("insert into public.idea_votes (idea, device) values ('hindi', $1)", [A]), "so do votes");
  await denied(who("select * from public.idea_counts()"), "and the count");
}

// --- changing and deleting someone else's ---
assert.equal((await b("update public.alerts set status = 'paused' where id = $1", [alert.id])).affectedRows, 0, "B cannot pause A's alert");
assert.equal((await b("delete from public.alerts where id = $1", [alert.id])).affectedRows, 0, "B cannot delete A's alert");
assert.equal((await b("delete from public.watchlist_items where id = $1", [watch.id])).affectedRows, 0, "B cannot take a stock off A's list");
assert.equal((await b("delete from public.portfolio_imports where id = $1", [imported.id])).affectedRows, 0, "B cannot delete A's portfolio");
assert.equal((await b("update public.agent_threads set title = 'x' where id = $1", [thread.id])).affectedRows, 0, "B cannot rename A's chat");

assert.equal((await b("delete from public.push_devices where id = $1", [device.id])).affectedRows, 0, "B cannot turn off A's phone");

// --- adding a row in someone else's name ---
await denied(turnOn(b, A, at("phone-of-b")), "B cannot have A's alerts sent to their own phone");
await denied(turnOn(b, A, at("phone-of-a")), "nor add A's phone again as A");
await denied(turnOn(visitor, A, at("visitor")), "a visitor cannot either");
assert.deepEqual((await server("select id from public.push_devices")).rows, [device], "and A's phone is still there after all that");
await denied(a("update public.push_devices set user_id = $1", [B]), "a device is added or removed, never changed");
await denied(a("insert into public.push_devices (id, user_id, name, endpoint, p256dh, auth) values ($1, $2, 'x', $3, $4, $5)", [DEVICE, A, at("x"), P256, AUTH]), "its number is ours to give");
await denied(b("insert into public.watchlist_items (user_id, symbol) values ($1, 'INFY')", [A]), "B cannot add to A's list");
await denied(b("insert into public.alerts (user_id, symbol, triggers) values ($1, 'INFY', '{}')", [A]), "B cannot set an alert as A");
await denied(b("insert into public.portfolio_imports (user_id, source, holdings) values ($1, 'csv', '[]')", [A]), "B cannot save a portfolio as A");
await denied(b("insert into public.portfolio_imports (source, holdings) values ('csv', '[]')"), "nor one that belongs to nobody");
await denied(b("insert into public.portfolio_diagnostics (import_id, health_score, doctors_note, model) values ($1, 1, 'x', 'm')", [imported.id]), "B cannot add to A's portfolio check");
await denied(b("insert into public.agent_threads (user_id) values ($1)", [A]), "B cannot start a chat as A");
await denied(a("update public.alerts set user_id = $1", [B]), "A cannot hand an alert to B");
await denied(a("update public.alerts set last_notified_at = null"), "A cannot make an alert send again at once");

// --- what only our server may write ---
await denied(a("update public.profiles set plan = 'pro_annual'"), "nobody can give themselves a paid plan");
await denied(a("insert into public.profiles (user_id, plan) values ($1, 'pro_annual') on conflict (user_id) do update set plan = 'pro_annual'", [A]), "nor by adding a profile");
await denied(a("delete from public.profiles"), "nor delete one");
await denied(a("insert into public.newsletter_subscribers (email) values ('c@example.test')"), "nor write to the mailing list");
await denied(visitor("insert into public.newsletter_subscribers (email, unsubscribe_token) values ('<b>x</b>', 'x')"), "a visitor cannot either");
await denied(a("insert into public.agent_messages (thread_id, role, content) values ($1, 'system', 'x')", [thread.id]), "nor put words in the assistant's mouth");
for (const t of ["filings", "guidance_signals", "ipo_snapshot", "news_articles"]) {
  await denied(a(`delete from public.${t}`), `${t}: only our jobs write`);
  await denied(visitor(`delete from public.${t}`), `${t}: only our jobs write`);
}
assert.equal((await server("update public.profiles set plan = 'pro_monthly' where user_id = $1", [B])).affectedRows, 1, "the payment webhook can");
await server("update public.profiles set plan = 'free' where user_id = $1", [B]);

// --- plan limits, also when our own pages are skipped ---
const full = (p: Promise<unknown>, why: string) => assert.rejects(p, (e: { hint?: string }) => e.hint === "plan_limit", why);
const free = PLANS.free;
for (let i = 0; i < free.maxWatchlistItems; i++) await b("insert into public.watchlist_items (user_id, symbol) values ($1, $2)", [B, `S${i}`]);
await full(b("insert into public.watchlist_items (user_id, symbol) values ($1, 'ONEMORE')", [B]), "the watchlist stops at the free limit");
for (let i = 0; i < free.maxAlerts; i++) await b("insert into public.alerts (user_id, symbol, triggers) values ($1, $2, '{}')", [B, `S${i}`]);
await full(b("insert into public.alerts (user_id, symbol, triggers) values ($1, 'ONEMORE', '{}')", [B]), "so do alerts");
await b("update public.alerts set status = 'paused' where symbol = 'S0'");
await b("insert into public.alerts (user_id, symbol, triggers) values ($1, 'NEXT', '{}')", [B]);
await full(b("update public.alerts set status = 'active' where symbol = 'S0'"), "switching a paused one back on counts too");
await b("update public.alerts set label = 'still works at the limit' where symbol = 'S1'");
await server("update public.profiles set plan = 'pro_monthly' where user_id = $1", [B]);
await b("insert into public.watchlist_items (user_id, symbol) values ($1, 'ONEMORE')", [B]);
await assert.rejects(b("insert into public.alerts (user_id, symbol, label) values ($1, 'TCS', $2)", [B, "x".repeat(5000)]), "rows have a size limit");

const refused = (p: Promise<unknown>, why: string) => assert.rejects(p, (e: { code?: string }) => e.code === "23514", why);
await refused(turnOn(b, B, "http://fcm.googleapis.com/x"), "a device's address is on https");
await refused(turnOn(b, B, at("x".repeat(1000))), "and has a size limit");
await refused(b("insert into public.push_devices (user_id, name, endpoint, p256dh, auth) values ($1, 'x', $2, $3, 'short')", [B, at("x"), P256]), "its keys are the right length");
await refused(b("insert into public.push_devices (user_id, name, endpoint, p256dh, auth) values ($1, $2, $3, $4, $5)", [B, "x".repeat(61), at("x"), P256, AUTH]), "and so is its name");

// --- devices: one browser, one person, and not without end ---
for (let i = 0; i < 2; i++) await turnOn(b, B, at("laptop-of-b"));
assert.equal((await b("select id from public.push_devices")).rows.length, 1, "turning the same one on twice is one device");
await turnOn(b, B, at("phone-of-a"));
assert.equal((await a("select id from public.push_devices")).rows.length, 0, "a shared phone stops showing the alerts of the person before");
await turnOn(a, A, at("phone-of-a"));
for (let i = 1; i < MAX_DEVICES; i++) await turnOn(b, B, at(`device-${i}`));
await assert.rejects(turnOn(b, B, at("one-more")), (e: { hint?: string }) => e.hint === "device_limit", "there is a most");
await turnOn(b, B, at("device-1"));
assert.equal((await b("delete from public.push_devices where user_id = $1", [B])).affectedRows, MAX_DEVICES, "all can be turned off at once");

// --- two-step login ---
await db.query("insert into auth.mfa_factors (id, user_id, status) values (gen_random_uuid(), $1, 'unverified')", [A]);
assert.equal((await a("select * from public.alerts")).rows.length, 1, "half set up changes nothing");
await db.query("update auth.mfa_factors set status = 'verified'");
for (const t of OWN) assert.equal((await a(`select ${cols(t)} from public.${t}`)).rows.length, 0, `${t}: closed until the code is given`);
await denied(a("insert into public.watchlist_items (user_id, symbol) values ($1, 'INFY')", [A]), "nothing can be added either");
await denied(turnOn(a, A, at("phone-of-a")), "nor a device");
for (const t of OWN) assert.equal((await as(db, "authenticated", person(A, "aal2"), `select ${cols(t)} from public.${t}`)).rows.length, 1, `${t}: open after the code`);
assert.equal((await b("select * from public.profiles")).rows.length, 1, "others are not affected");

// --- deleting an account takes everything with it ---
await db.query("delete from auth.users where id = $1", [A]);
for (const t of OWN.filter((x) => x !== "profiles")) assert.equal((await server(`select * from public.${t} where ${t === "watchlist_items" || t === "alerts" ? "user_id" : "id::text"} = '${A}'`)).rows.length, 0);
assert.equal((await server("select * from public.portfolio_imports")).rows.length, 0, "portfolios go with the account");
assert.equal((await server("select * from public.agent_messages")).rows.length, 0, "chats go with the account");
assert.equal((await server("select * from public.push_devices")).rows.length, 0, "devices go with the account");

// --- the migration can be run twice, and on a database where the chat tables were never made ---
const { readFileSync } = await import("node:fs");
const latest = readFileSync(new URL("../supabase/migrations/0045_account_security.sql", import.meta.url), "utf8");
await db.exec(latest);
await db.exec("drop table public.agent_actions, public.agent_messages, public.agent_threads;" + latest);
// Supabase is ending the habit of giving every new table to our server by itself, so this one asks.
await db.exec("revoke all on public.push_devices from service_role;" + readFileSync(new URL("../supabase/migrations/0047_push_devices.sql", import.meta.url), "utf8"));
await turnOn(b, B, at("phone-of-b"));
assert.equal((await server("select user_id, endpoint, p256dh, auth from public.push_devices")).rows.length, 1);
assert.equal((await server("delete from public.push_devices")).affectedRows, 1);
await db.close();
console.log("database rules ok");
